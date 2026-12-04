// -----------------------------------------------------------------------------
// The ASCOM Alpaca integration: every handler, registered on a Gladys client.
//
//   - discovery: the Alpaca servers typed in the configuration, those found
//     before (/data), and, when discovery is on, those answering the UDP
//     datagram Gladys broadcasts on port 32227 (scanNetwork); each server
//     lists its devices (management API), each new device is probed once
//     (capabilities kept in /data) and offered on the Discovery screen;
//   - a 1 s clock reads each device when due: every 2 to 30 s (the
//     configuration), the weather every 30 s at most, a device that does not
//     answer every 30 s; one DeviceState request when the device has it;
//   - only the changed states are published (publishChangedStates); the
//     scene triggers fire on transitions (events.js);
//   - the commands (roof, shutter, cover, calibrator, tracking, switches) and
//     the actions that move hardware need "Allow the control": off by default.
//
// Transport: local (the Alpaca servers of the network). index.js only creates
// the SDK client; the tests drive this module with the fake Gladys of the SDK
// and a fake Alpaca client.
// -----------------------------------------------------------------------------

import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  normalizeConfig,
  readLanguage,
  guessLanguage,
  resolveTimezone,
  INTERNAL_KEYS,
  AUTO_LANGUAGE,
} from './config.js';
import {
  createAlpacaApi,
  parseDiscoveryReply,
  DISCOVERY_PORT,
  DISCOVERY_PAYLOAD,
  AlpacaError,
  ERRORS,
} from './alpaca-api.js';
import { SUPPORTED_TYPES, probe, readState, ensureConnected } from './alpaca.js';
import { buildDevice, buildStates, idsOf, deviceName } from './device.js';
import { commandFor, securePlan } from './commands.js';
import { TRIGGERS, SCENE_ACTIONS, detectEvents } from './events.js';
import { WIDGETS, WIDGET_ACTIONS, buildObservatoryWidget, buildDevicesWidget } from './widgets.js';
import { createState, DEFAULT_PATH } from './state.js';
import { t, all, isLanguage } from './i18n.js';

const ACTIONS = { TEST: 'test_connection' };
const TICK_MS = 1000;
// The weather changes slowly: at most once every 30 s.
const CONDITIONS_MIN_MS = 30 * 1000;
// A device that does not answer is tried again this often.
const RETRY_MS = 30 * 1000;
// A device silent this long triggers a new discovery (its address may have
// changed), at most once per DISCOVERY_GAP_MS.
const SILENT_REDISCOVERY_MS = 5 * 60 * 1000;
const DISCOVERY_GAP_MS = 15 * 60 * 1000;
const SCAN_SECONDS = 3;
// "Secure the observatory": how long the telescopes may take to park
// before the roofs close anyway (the action times out at 120 s).
const PARK_WAIT_MS = 60 * 1000;
const PARK_CHECK_MS = 2000;
// requestWidgetRefresh: at most once every 10 s per widget.
const WIDGET_REFRESH_GAP_MS = 10 * 1000;
// publishChangedStates also re-sends an unchanged value this old.
const HEARTBEAT_MS = 30 * 60 * 1000;

const serverKey = (server) => `${server.host}:${server.port}`;
const paramOf = (device, name) => (device.params ?? []).find((param) => param.name === name)?.value;

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {object} [options.api] - An Alpaca client (tests).
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {Function} [options.sleep] - `(ms) => Promise` (tests).
 * @param {string|null} [options.statePath] - File of the state (null: memory).
 * @param {number} [options.tickMs] - Clock period, 0 for none (tests).
 * @param {string} [options.timezone] - IANA timezone (language guess).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    api = createAlpacaApi(),
    now = () => Date.now(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    statePath = DEFAULT_PATH,
    tickMs = TICK_MS,
    timezone = resolveTimezone(),
    logger = sdkLogger,
  } = {},
) {
  const state = createState({ path: statePath, logger });
  let config = normalizeConfig({});
  let language = null;
  // external id -> model { key, uniqueId, name, type, number, server, caps,
  // state, reachable, error, lastSeenAt, nextReadAt, memo }
  const models = new Map();
  // "host:port" -> { name, reachable, error }
  const servers = new Map();
  let lastDiscovery = null;
  let lastStatus = null;
  let lastDiscoveryRunAt = -Infinity;
  let discovering = null;
  let reading = null;
  let readAgain = null;
  let timer = null;
  let running = Promise.resolve();
  const widgetRefreshedAt = new Map();

  const textLanguage = () =>
    config.language !== AUTO_LANGUAGE ? config.language : (language ?? guessLanguage(timezone));
  const createdIds = () => new Set((gladys.devices ?? []).map((device) => device.external_id));
  const list = () => [...models.values()];
  const reachableServers = () => [...servers.values()].filter((server) => server.reachable).length;

  // --- Publishing ---------------------------------------------------------------

  /** @description Offer every probed device on the Discovery screen. */
  async function publishDiscovery({ force = false } = {}) {
    if (!gladys.connected) return;
    const devices = list()
      .filter((model) => model.caps)
      .map((model) => buildDevice(gladys, model, textLanguage()));
    const signature = JSON.stringify(
      devices.map((d) => [d.external_id, d.name, d.params, d.features.map((f) => [f.name, f.max])]),
    );
    if (!force && signature === lastDiscovery) return;
    try {
      await gladys.publishDiscoveredDevices(devices);
      lastDiscovery = signature;
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /**
   * @description Publish the changed states of the devices the user created.
   * @param {object[]} which - Models.
   */
  async function publishStates(which) {
    if (!gladys.connected) return;
    const created = createdIds();
    const states = which
      .filter((model) => created.has(model.key) && model.caps && model.reachable)
      .flatMap((model) => buildStates(gladys, model, textLanguage()));
    if (states.length === 0) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  /** @description Ask Gladys to fetch the widgets again (10 s apart at least). */
  function refreshWidgets() {
    if (!gladys.connected) return;
    Object.values(WIDGETS).forEach((key) => {
      const last = widgetRefreshedAt.get(key) ?? -Infinity;
      if (now() - last < WIDGET_REFRESH_GAP_MS) return;
      widgetRefreshedAt.set(key, now());
      try {
        gladys.requestWidgetRefresh(key);
      } catch (err) {
        logger.warn(`Unable to refresh the widget ${key}: ${err.message}`);
      }
    });
  }

  /**
   * @description The message of the current state.
   * @returns {{connected: boolean, message: object}} The status.
   */
  function statusMessage() {
    if (servers.size === 0) return { connected: false, message: all('statusNoServer') };
    if (reachableServers() === 0) {
      const [first] = servers.entries();
      return {
        connected: false,
        message: all('statusUnreachable', { server: first[0], error: first[1].error ?? 'network' }),
      };
    }
    const answering = list().filter((model) => model.reachable).length;
    return {
      connected: true,
      message: all('statusOk', { servers: reachableServers(), devices: models.size, answering }),
    };
  }

  /** @description Show the state in the Configuration screen. */
  async function reportStatus() {
    const status = statusMessage();
    const signature = JSON.stringify(status);
    if (!gladys.connected || signature === lastStatus) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(status.connected, status.message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the status', err);
    }
  }

  /**
   * @description Fire a scene event; a refusal is logged, never thrown.
   * @param {string} key - The trigger.
   * @param {object} data - Its data.
   */
  async function fire(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  // --- Models -------------------------------------------------------------------

  /**
   * @description Add or update a model (where it is, what it can do).
   * @param {object} found - `{ uniqueId, name, type, number, server, caps? }`.
   * @returns {object} The model.
   */
  function upsertModel(found) {
    const key = idsOf(gladys, found).device;
    const existing = models.get(key);
    const model = existing ?? {
      key,
      state: null,
      reachable: false,
      error: null,
      lastSeenAt: 0,
      nextReadAt: 0,
      memo: {},
    };
    Object.assign(model, {
      uniqueId: found.uniqueId ?? model.uniqueId ?? '',
      name: found.name || model.name || '',
      type: found.type,
      number: found.number,
      server: found.server,
      caps: found.caps ?? model.caps ?? null,
    });
    // A new address: read at once.
    if (existing && serverKey(existing.server) !== serverKey(found.server)) model.nextReadAt = 0;
    models.set(key, model);
    if (model.caps) {
      const { uniqueId, name, type, number, server, caps } = model;
      state.setDevice(key, { uniqueId, name, type, number, server, caps });
    }
    return model;
  }

  /** @description The models known before any discovery: /data, then the created devices. */
  function loadModels() {
    for (const device of state.devices()) {
      if (SUPPORTED_TYPES.includes(device.type) && device.server?.host) upsertModel(device);
    }
    for (const device of gladys.devices ?? []) {
      if (models.has(device.external_id)) continue;
      const type = paramOf(device, 'ALPACA_TYPE');
      const host = paramOf(device, 'ALPACA_HOST');
      const port = Number(paramOf(device, 'ALPACA_PORT'));
      const number = Number(paramOf(device, 'ALPACA_NUMBER'));
      if (!SUPPORTED_TYPES.includes(type) || !host || !(port > 0) || !Number.isInteger(number))
        continue;
      upsertModel({
        uniqueId: paramOf(device, 'ALPACA_UNIQUE_ID') ?? '',
        name: device.name,
        type,
        number,
        server: { host, port },
      });
    }
  }

  // --- Discovery ----------------------------------------------------------------

  /**
   * @description The servers answering the Alpaca discovery datagram.
   * @returns {Promise<object[]>} `[{ host, port }]`.
   */
  async function scanServers() {
    try {
      const replies = await gladys.scanNetwork('udp-active-broadcast', {
        port: DISCOVERY_PORT,
        payload: DISCOVERY_PAYLOAD,
        timeoutSeconds: SCAN_SECONDS,
      });
      const found = (replies ?? [])
        .map((reply) => ({
          host: reply.source_ip,
          port: parseDiscoveryReply(reply.payload_base64),
        }))
        .filter((server) => server.host && server.port);
      for (const server of found) state.setServer({ ...server, seenAt: now() });
      logger.info(`Alpaca discovery: ${found.length} server(s)`);
      return found;
    } catch (err) {
      logger.warn(`Alpaca discovery failed: ${err.message}`);
      return [];
    }
  }

  /**
   * @description Find the servers and their devices; probe the new devices.
   * @param {object} [options] - Options.
   * @param {boolean} [options.scan] - Broadcast the discovery datagram.
   * @param {boolean} [options.reprobe] - Read the capabilities again.
   * @returns {Promise<void>} Done.
   */
  function discover({ scan = false, reprobe = false } = {}) {
    if (discovering) return discovering;
    discovering = (async () => {
      lastDiscoveryRunAt = now();
      const found = scan && config.discovery ? await scanServers() : [];
      const candidates = new Map();
      for (const server of [...config.servers, ...state.servers(), ...found]) {
        candidates.set(serverKey(server), { host: server.host, port: server.port });
      }
      // The servers of the devices already known, even when nothing else lists them.
      for (const model of list()) candidates.set(serverKey(model.server), model.server);
      for (const [key, server] of candidates) {
        let devices;
        try {
          devices = await api.configuredDevices(server);
          const description = await api.description(server).catch(() => null);
          servers.set(key, { name: description?.name ?? '', reachable: true, error: null });
        } catch (err) {
          servers.set(key, {
            name: servers.get(key)?.name ?? '',
            reachable: false,
            error: err.message.slice(0, 120),
          });
          logger.warn(`Alpaca server ${key}: ${err.message}`);
          continue;
        }
        for (const item of devices.filter((device) => SUPPORTED_TYPES.includes(device.type))) {
          const model = upsertModel({ ...item, server });
          if (model.caps && !reprobe) continue;
          try {
            model.caps = await probe(api, model);
            upsertModel(model);
            logger.info(`Alpaca ${model.type} ${model.number} on ${key}: ${deviceName(model)}`);
          } catch (err) {
            model.error = err.message.slice(0, 200);
            logger.warn(
              `Unable to read the capabilities of ${model.type} ${model.number} on ${key}: ${err.message}`,
            );
          }
        }
      }
      state.save();
      await publishDiscovery();
      await reportStatus();
      refreshWidgets();
    })().finally(() => {
      discovering = null;
    });
    return discovering;
  }

  // --- Readings ------------------------------------------------------------------

  /**
   * @description Read one device; a "not connected" device is connected and
   * read again once.
   * @param {object} model - The model.
   * @returns {Promise<void>} Done.
   */
  async function readModel(model) {
    const interval =
      model.type === 'observingconditions'
        ? Math.max(CONDITIONS_MIN_MS, config.pollSeconds * 1000)
        : config.pollSeconds * 1000;
    try {
      if (!model.caps) {
        model.caps = await probe(api, model);
        upsertModel(model);
        await publishDiscovery();
      }
      try {
        model.state = await readState(api, model, model.caps, model.memo);
      } catch (err) {
        if (!(err instanceof AlpacaError && err.number === ERRORS.NOT_CONNECTED)) throw err;
        await ensureConnected(api, model);
        model.state = await readState(api, model, model.caps, model.memo);
      }
      model.reachable = true;
      model.error = null;
      model.lastSeenAt = now();
      model.nextReadAt = now() + interval;
      servers.set(serverKey(model.server), {
        ...(servers.get(serverKey(model.server)) ?? { name: '' }),
        reachable: true,
        error: null,
      });
    } catch (err) {
      model.reachable = false;
      model.error = err.message.slice(0, 200);
      model.nextReadAt = now() + Math.max(RETRY_MS, interval);
    }
  }

  /**
   * @description Read the due devices, publish, fire the triggers. One
   * reading at a time: a request during a reading runs again right after it
   * (the caller waits for both).
   * @param {object} [options] - Options.
   * @param {boolean} [options.all] - Read every device now.
   * @returns {Promise<void>} Done.
   */
  function readDue({ all: everything = false } = {}) {
    if (reading) {
      readAgain = readAgain || { all: false };
      if (everything) readAgain.all = true;
      return reading;
    }
    reading = (async () => {
      let pass = { all: everything };
      while (pass) {
        readAgain = null;
        await readPass(pass.all);
        pass = readAgain;
      }
    })().finally(() => {
      reading = null;
    });
    return reading;
  }

  /**
   * @description One reading of the due devices.
   * @param {boolean} everything - Every device, due or not.
   * @returns {Promise<void>} Done.
   */
  async function readPass(everything) {
    const due = list().filter((model) => everything || now() >= model.nextReadAt);
    if (due.length === 0) return;
    const created = createdIds();
    const changed = [];
    for (const model of due) {
      const before = JSON.stringify([model.reachable, model.state]);
      await readModel(model);
      if (JSON.stringify([model.reachable, model.state]) !== before) changed.push(model);
      const result = detectEvents(state.snapshot(model.key), model, {
        device: model.key,
        name: deviceName(model, textLanguage()),
      });
      state.setSnapshot(model.key, result.snapshot);
      if (created.has(model.key)) {
        for (const event of result.events) await fire(event.key, event.data);
      }
    }
    state.save();
    await publishStates(due);
    await reportStatus();
    if (changed.length > 0) refreshWidgets();
    // A device silent for a while may have a new address: discover again.
    const silent = list().some(
      (model) =>
        created.has(model.key) &&
        !model.reachable &&
        now() - (model.lastSeenAt || 0) > SILENT_REDISCOVERY_MS,
    );
    if (silent && config.discovery && now() - lastDiscoveryRunAt > DISCOVERY_GAP_MS) {
      running = discover({ scan: true });
    }
  }

  /** @description The clock. */
  async function tick() {
    if (!gladys.connected) return;
    await readDue();
  }

  // --- Commands ---------------------------------------------------------------------

  /** @description Refuse a command while the control is off. */
  function requireControl() {
    if (!config.allowControl) {
      throw new Error(
        'The control of the hardware is off: turn on "Allow the control" in the configuration',
      );
    }
  }

  /**
   * @description Run a call on a device, then read it again soon.
   * @param {object} model - The model.
   * @param {string} member - The method.
   * @param {object} params - Its parameters.
   * @returns {Promise<void>} Done.
   */
  async function call(model, member, params = {}) {
    logger.info(`Alpaca ${model.type} ${model.number}: ${member} ${JSON.stringify(params)}`);
    try {
      await api.put(model, member, params);
    } catch (err) {
      if (!(err instanceof AlpacaError && err.number === ERRORS.NOT_CONNECTED)) throw err;
      await ensureConnected(api, model);
      await api.put(model, member, params);
    }
    model.nextReadAt = 0;
  }

  /**
   * @description Make the observatory safe: park, then close, then cover.
   * @param {object} options - `{ parkTelescopes, closeRoofs, closeCovers }`.
   * @returns {Promise<{commands: number, errors: string[]}>} What was done.
   */
  async function secure(options) {
    requireControl();
    await readDue({ all: true });
    const calls = securePlan(
      list().filter((model) => model.reachable),
      options,
    );
    const errors = [];
    let commands = 0;
    const telescopes = calls.filter((item) => item.member === 'park');
    for (const item of telescopes) {
      try {
        await call(item.model, item.member, item.params);
        commands += 1;
      } catch (err) {
        errors.push(`${deviceName(item.model)}: ${err.message}`);
      }
    }
    // A roof must not close on a raised tube: wait for the telescopes to park.
    if (telescopes.length > 0 && calls.some((item) => item.member === 'closeshutter')) {
      const deadline = now() + PARK_WAIT_MS;
      while (now() < deadline) {
        await sleep(PARK_CHECK_MS);
        await Promise.all(telescopes.map((item) => readModel(item.model)));
        if (telescopes.every((item) => item.model.state?.atPark)) break;
      }
      if (!telescopes.every((item) => item.model.state?.atPark))
        errors.push('telescope not parked in time, roof closed anyway');
    }
    for (const item of calls.filter((entry) => entry.member !== 'park')) {
      try {
        await call(item.model, item.member, item.params);
        commands += 1;
      } catch (err) {
        errors.push(`${deviceName(item.model)}: ${err.message}`);
      }
    }
    running = readDue({ all: true });
    return { commands, errors };
  }

  gladys.onSetValue(async (device, feature, value) => {
    const model = models.get(device.external_id);
    if (!model?.caps) throw new Error('Unknown Alpaca device');
    requireControl();
    const key = String(feature.external_id).split(':').pop();
    const { member, params } = commandFor(model, key, value);
    await call(model, member, params);
    running = readDue();
  });

  // --- Scene actions ----------------------------------------------------------------

  gladys.onSceneAction(SCENE_ACTIONS.SECURE, async (fields = {}) => {
    const { commands, errors } = await secure({
      parkTelescopes: fields.park_telescopes !== false,
      closeRoofs: fields.close_roofs !== false,
      closeCovers: fields.close_covers !== false,
    });
    return { commands, errors: errors.join(' · ').slice(0, 1000) };
  });

  /**
   * @description The model of a scene action field.
   * @param {object} fields - The fields.
   * @param {string[]} types - The device types allowed.
   * @returns {object} The model.
   */
  function requireModel(fields, types) {
    const model = models.get(fields.device);
    if (!model || !types.includes(model.type)) throw new Error('Choose a telescope or a dome');
    return model;
  }

  gladys.onSceneAction(SCENE_ACTIONS.PARK, async (fields = {}) => {
    requireControl();
    const model = requireModel(fields, ['telescope', 'dome']);
    if (model.caps && model.caps.canPark === false)
      throw new Error(`${deviceName(model)} cannot park`);
    await call(model, 'park');
    running = readDue();
    return undefined;
  });

  gladys.onSceneAction(SCENE_ACTIONS.UNPARK, async (fields = {}) => {
    requireControl();
    const model = requireModel(fields, ['telescope']);
    if (model.caps && model.caps.canUnpark === false)
      throw new Error(`${deviceName(model)} cannot unpark`);
    await call(model, 'unpark');
    running = readDue();
    return undefined;
  });

  // --- Configuration button ----------------------------------------------------------

  gladys.onAction(ACTIONS.TEST, async () => {
    await discover({ scan: true });
    await readDue({ all: true });
    return all((lang) => {
      const parts = [statusMessage().message[lang]];
      for (const [key, server] of servers) {
        const devices = list().filter((model) => serverKey(model.server) === key);
        parts.push(
          server.reachable
            ? t('testServer', lang, {
                server: key,
                name: server.name || 'Alpaca',
                list:
                  devices
                    .map((model) => `${deviceName(model, lang)} (${t(`type_${model.type}`, lang)})`)
                    .join(', ') || t('testNoDevice', lang),
              })
            : t('testServerDown', lang, { server: key, error: server.error ?? 'network' }),
        );
      }
      if (!config.allowControl) parts.push(t('controlOff', lang));
      return parts.join(' · ').slice(0, 2000);
    });
  });

  // --- Widgets ------------------------------------------------------------------------

  /**
   * @description Remember the language of the last widget request.
   * @param {string} lang - The language of the request.
   */
  function rememberLanguage(lang) {
    if (!isLanguage(lang) || lang === language) return;
    const before = textLanguage();
    language = lang;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
    if (textLanguage() !== before) {
      publishDiscovery();
      publishStates(list());
    }
  }

  gladys.onWidgetGet(WIDGETS.OBSERVATORY, async ({ language: lang, units } = {}) => {
    rememberLanguage(lang);
    return buildObservatoryWidget({
      models: list().filter((model) => model.caps),
      allowControl: config.allowControl,
      language: isLanguage(lang) ? lang : textLanguage(),
      units,
    });
  });

  gladys.onWidgetGet(WIDGETS.DEVICES, async ({ language: lang } = {}) => {
    rememberLanguage(lang);
    return buildDevicesWidget({
      models: list(),
      servers: servers.size,
      language: isLanguage(lang) ? lang : textLanguage(),
      now: now(),
    });
  });

  /**
   * @description The buttons of the widgets.
   * @param {string} actionKey - The button.
   * @returns {Promise<object>} The toast.
   */
  async function widgetAction(actionKey) {
    try {
      switch (actionKey) {
        case WIDGET_ACTIONS.OPEN_ROOF:
        case WIDGET_ACTIONS.CLOSE_ROOF: {
          requireControl();
          const dome = list().find(
            (model) => model.type === 'dome' && model.caps?.canSetShutter && model.reachable,
          );
          if (!dome) return all('toastNoRoof');
          await call(dome, actionKey === WIDGET_ACTIONS.OPEN_ROOF ? 'openshutter' : 'closeshutter');
          running = readDue();
          return all(actionKey === WIDGET_ACTIONS.OPEN_ROOF ? 'toastOpening' : 'toastClosing');
        }
        case WIDGET_ACTIONS.SECURE: {
          const { commands, errors } = await secure({});
          return errors.length
            ? all((lang) =>
                t('toastSecuredErrors', lang, { n: commands, error: errors[0].slice(0, 100) }),
              )
            : all('toastSecured', { n: commands });
        }
        case WIDGET_ACTIONS.SCAN:
          await discover({ scan: true });
          return all('toastScanned', { servers: servers.size, devices: models.size });
        default:
          throw new Error(`Unknown button ${actionKey}`);
      }
    } catch (err) {
      if (String(err.message).startsWith('Unknown button')) throw err;
      logger.warn(`Widget action ${actionKey} failed: ${err.message}`);
      if (!config.allowControl) return all('toastControlOff');
      return all((lang) => t('toastFailed', lang, { error: err.message.slice(0, 120) }));
    }
  }
  Object.values(WIDGETS).forEach((key) => gladys.onWidgetAction(key, widgetAction));

  // --- Devices and configuration --------------------------------------------------

  gladys.onScanRequest(async () => {
    await discover({ scan: true, reprobe: true });
    await publishDiscovery({ force: true });
  });

  gladys.onDeviceCreated(async (device) => {
    const model = models.get(device.external_id);
    if (!model) return;
    await readModel(model);
    state.setSnapshot(
      model.key,
      detectEvents(null, model, { device: model.key, name: deviceName(model) }).snapshot,
    );
    await publishStates([model]);
    refreshWidgets();
  });

  gladys.onDeviceUpdated(async (device) => {
    const model = models.get(device.external_id);
    if (model) await publishStates([model]);
  });

  gladys.onConfigUpdated(async (raw) => {
    const previous = { ...config, language: textLanguage() };
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    if (textLanguage() !== previous.language) {
      await publishDiscovery();
      await publishStates(list());
    }
    if (
      JSON.stringify(config.servers) !== JSON.stringify(previous.servers) ||
      (config.discovery && !previous.discovery)
    ) {
      await discover({ scan: config.discovery });
    }
    if (config.pollSeconds !== previous.pollSeconds)
      list().forEach((model) => (model.nextReadAt = 0));
    refreshWidgets();
  });

  gladys.on('connected', async () => {
    const raw = gladys.config ?? {};
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    lastStatus = null;
    lastDiscovery = null;
    loadModels();
    running = discover({ scan: config.discovery }).then(() => readDue({ all: true }));
    await running;
    if (tickMs > 0 && timer === null) {
      timer = setInterval(() => {
        running = tick().catch((err) => logger.error('Tick failed', err));
      }, tickMs);
      timer.unref?.();
    }
  });

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stop();
    await running;
    state.save();
  });

  return {
    tick,
    stop,
    state,
    discover,
    readDue,
    models: () => list(),
    model: (key) => models.get(key) ?? null,
    servers: () => servers,
    idle: async () => {
      let last;
      do {
        last = running;
        await last;
        await discovering;
        await reading;
      } while (last !== running);
    },
  };
}

export { ACTIONS, TICK_MS, RETRY_MS, PARK_WAIT_MS, CONDITIONS_MIN_MS, TRIGGERS, createApp };
