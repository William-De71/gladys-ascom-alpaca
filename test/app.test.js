// The whole integration against the fake Gladys of the SDK and the real Alpaca
// client talking to a made-up observatory (test/helpers/observatory.js):
// discovery, devices, readings, commands, the control switch, the secure
// action, triggers, unreachable servers, persistence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { createApp, RETRY_MS } from '../src/app.js';
import { createAlpacaApi, DISCOVERY_PORT } from '../src/alpaca-api.js';
import { fakeObservatory, SERVER } from './helpers/observatory.js';

const T0 = Date.parse('2026-12-04T21:00:00Z');
const UID = (n) => `a1b2c3d4-0000-4000-8000-00000000000${n}`;
const EXT = (type, n) => `ext:test-integration:${type}:${UID(n)}`;
const REPLY = {
  source_ip: SERVER.host,
  source_port: 32227,
  payload_base64: Buffer.from('{"AlpacaPort": 11111}').toString('base64'),
};

async function start({
  config = { language: 'en' },
  fetch = fakeObservatory(),
  scan = [REPLY],
  statePath = null,
  created = true,
  devices = [],
} = {}) {
  const clock = { now: T0 };
  const gladys = createFakeGladys({
    config: { ...config },
    devices,
    scanResults: { 'udp-active-broadcast': scan },
  });
  const app = createApp(gladys, {
    api: createAlpacaApi({ fetch, random: () => 0.5 }),
    now: () => clock.now,
    sleep: async (ms) => {
      clock.now += ms;
    },
    statePath,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  await app.idle();
  if (created && devices.length === 0) {
    for (const device of gladys.fake.discoveredDevices) await gladys.fake.deviceCreated(device);
  }
  const advance = async (ms) => {
    clock.now += ms;
    await app.tick();
    await app.idle();
  };
  const state = (ext, key) => gladys.fake.lastState(`${ext}:${key}`);
  return { gladys, app, fetch, clock, advance, state };
}

test('discovery through Gladys: the datagram on UDP 32227, then the devices of the server', async () => {
  const { gladys } = await start({ created: false });
  assert.deepEqual(
    gladys.fake.scans.map((scan) => [
      scan.type,
      scan.port,
      Buffer.from(scan.payload_base64, 'base64').toString(),
    ]),
    [['udp-active-broadcast', DISCOVERY_PORT, 'alpacadiscovery1']],
  );
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => [d.name, d.external_id, d.features.length]),
    [
      ['Rain and cloud safety', EXT('safetymonitor', 1), 1],
      ['Boltwood weather', EXT('observingconditions', 2), 9],
      ['Roll-off roof', EXT('dome', 3), 3],
      ['EQ6-R Pro', EXT('telescope', 4), 2],
      ['Flip-flat', EXT('covercalibrator', 5), 3],
      ['Pegasus power box', EXT('switch', 6), 4],
    ],
  );
  const roof = gladys.fake.discoveredDevices[2];
  assert.deepEqual(roof.params.slice(0, 4), [
    { name: 'ALPACA_HOST', value: '192.168.1.30' },
    { name: 'ALPACA_PORT', value: '11111' },
    { name: 'ALPACA_TYPE', value: 'dome' },
    { name: 'ALPACA_NUMBER', value: '0' },
  ]);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(
    gladys.fake.connectionStatus.message.en,
    '1 Alpaca server(s), 6 device(s), 6 answering.',
  );
});

test('readings: every feature of the observatory once the devices are created', async () => {
  const { state } = await start();
  assert.equal(state(EXT('safetymonitor', 1), 'safe'), 0, '0 = safe');
  assert.equal(state(EXT('observingconditions', 2), 'temperature'), 8.4);
  assert.equal(state(EXT('observingconditions', 2), 'sky_quality'), 21.3);
  assert.equal(
    state(EXT('observingconditions', 2), 'wind_speed'),
    undefined,
    'no wind sensor: no feature',
  );
  assert.equal(state(EXT('dome', 3), 'shutter'), -1, 'closed');
  assert.equal(state(EXT('dome', 3), 'roof_closed'), 1);
  assert.equal(state(EXT('dome', 3), 'shutter_status'), 'Closed');
  assert.equal(state(EXT('telescope', 4), 'status'), 'Tracking');
  assert.equal(state(EXT('telescope', 4), 'tracking'), 1);
  assert.equal(state(EXT('covercalibrator', 5), 'cover'), -1);
  assert.equal(state(EXT('covercalibrator', 5), 'calibrator'), 0);
  assert.equal(state(EXT('switch', 6), 'switch_0'), 1);
  assert.equal(state(EXT('switch', 6), 'switch_2'), 40);
  assert.equal(state(EXT('switch', 6), 'switch_3'), 12.6);
});

test('the control is off by default: nothing moves', async () => {
  const { gladys, fetch } = await start();
  const [roof] = gladys.fake.devices.filter((d) => d.external_id === EXT('dome', 3));
  const ack = await gladys.fake.setValue(roof, roof.features[0], 1);
  assert.match(ack.error ?? JSON.stringify(ack), /control of the hardware is off/);
  const action = await gladys.fake.sceneAction('secure_observatory', {});
  assert.match(action.error ?? JSON.stringify(action), /control of the hardware is off/);
  const toast = await gladys.fake.widgetAction('observatory', 'open_roof');
  assert.match(toast.data.message.fr, /Autoriser la commande/);
  assert.deepEqual(
    fetch.puts.filter((p) => p.member !== 'connected'),
    [],
  );
});

test('with the control: the roof opens and the states follow; switches, tracking, flat panel', async () => {
  const { gladys, fetch, advance, state } = await start({
    config: { language: 'en', allow_control: true },
  });
  const device = (type, n) => gladys.fake.devices.find((d) => d.external_id === EXT(type, n));
  const feature = (d, key) => d.features.find((f) => f.external_id.endsWith(`:${key}`));
  const roof = device('dome', 3);
  await gladys.fake.setValue(roof, feature(roof, 'shutter'), 1);
  await advance(0);
  assert.equal(state(EXT('dome', 3), 'shutter_status'), 'Opening');
  await advance(5000);
  assert.equal(state(EXT('dome', 3), 'shutter'), 1);
  assert.equal(state(EXT('dome', 3), 'roof_closed'), 0);

  const box = device('switch', 6);
  await gladys.fake.setValue(box, feature(box, 'switch_1'), 1);
  await gladys.fake.setValue(box, feature(box, 'switch_2'), 63.4);
  const mount = device('telescope', 4);
  await gladys.fake.setValue(mount, feature(mount, 'tracking'), 0);
  const flat = device('covercalibrator', 5);
  await gladys.fake.setValue(flat, feature(flat, 'calibrator'), 400);
  await advance(5000);
  assert.deepEqual(
    fetch.puts
      .filter((p) => p.member !== 'connected')
      .map((p) => [
        p.device,
        p.member,
        p.params.id ?? '',
        p.params.state ?? p.params.value ?? p.params.tracking ?? p.params.brightness ?? '',
      ]),
    [
      ['dome/0', 'openshutter', '', ''],
      ['switch/0', 'setswitch', '1', 'True'],
      ['switch/0', 'setswitchvalue', '2', '63'],
      ['telescope/0', 'tracking', '', 'False'],
      ['covercalibrator/0', 'calibratoron', '', '255'],
    ],
  );
  assert.equal(state(EXT('switch', 6), 'switch_1'), 1);
  assert.equal(state(EXT('switch', 6), 'switch_2'), 63);
  assert.equal(state(EXT('telescope', 4), 'tracking'), 0);
  assert.equal(state(EXT('covercalibrator', 5), 'calibrator'), 255);
  const readOnly = await gladys.fake.setValue(box, feature(box, 'switch_3'), 5);
  assert.match(readOnly.error ?? JSON.stringify(readOnly), /read-only/);
});

test('"Secure the observatory": the mount parks first, then the roof and the cover close', async () => {
  const fetch = fakeObservatory();
  fetch.devices['dome/0'].props.shutterstatus = 0;
  fetch.devices['covercalibrator/0'].props.coverstate = 3;
  fetch.devices['covercalibrator/0'].props.calibratorstate = 3;
  const { gladys } = await start({ config: { allow_control: true }, fetch });
  const ack = await gladys.fake.sceneAction('secure_observatory', {});
  assert.deepEqual(ack.data.outputs, { commands: 4, errors: '' });
  assert.deepEqual(
    fetch.puts.filter((p) => p.member !== 'connected').map((p) => `${p.device} ${p.member}`),
    [
      'telescope/0 park',
      'dome/0 closeshutter',
      'covercalibrator/0 calibratoroff',
      'covercalibrator/0 closecover',
    ],
  );
  const order = fetch.calls.filter((c) =>
    /telescope\/0\/(park|devicestate)|dome\/0\/closeshutter/.test(c),
  );
  assert.ok(
    order.indexOf('PUT /api/v1/dome/0/closeshutter') >
      order.indexOf('PUT /api/v1/telescope/0/park') + 1,
    'read the mount between',
  );
  // Already safe: nothing to send.
  const again = await gladys.fake.sceneAction('secure_observatory', {});
  assert.equal(again.data.outputs.commands, 0);
});

test('park and unpark actions; a roof that cannot park says so', async () => {
  const { gladys, fetch } = await start({ config: { allow_control: true } });
  await gladys.fake.sceneAction('park', { device: EXT('telescope', 4) });
  await gladys.fake.sceneAction('unpark', { device: EXT('telescope', 4) });
  const roof = await gladys.fake.sceneAction('park', { device: EXT('dome', 3) });
  assert.match(roof.error ?? JSON.stringify(roof), /cannot park/);
  const wrong = await gladys.fake.sceneAction('unpark', { device: EXT('switch', 6) });
  assert.match(wrong.error ?? JSON.stringify(wrong), /Choose a telescope/);
  assert.deepEqual(
    fetch.puts.filter((p) => p.member !== 'connected').map((p) => p.member),
    ['park', 'unpark'],
  );
});

test('triggers: a roof in error, a device lost then back — once each, never at the first reading', async () => {
  const { gladys, fetch, advance } = await start();
  assert.deepEqual(gladys.fake.sceneEvents, []);
  fetch.devices['dome/0'].props.shutterstatus = 4;
  await advance(5000);
  await advance(5000);
  assert.deepEqual(gladys.fake.sceneEvents, [
    {
      key: 'shutter_error',
      data: { device: EXT('dome', 3), device_name: 'Roll-off roof', kind: 'roof' },
    },
  ]);
  fetch.down = true;
  // The weather station is read every 30 s: every device has been read once.
  await advance(30000);
  assert.equal(gladys.fake.sceneEvents.length, 7, 'six devices lost');
  assert.deepEqual(gladys.fake.sceneEvents[1].data.state, 'lost');
  assert.match(gladys.fake.sceneEvents[1].data.error, /ECONNREFUSED/);
  assert.equal(
    gladys.fake.connectionStatus.connected,
    true,
    'the server answered at the last discovery',
  );
  await advance(5000);
  assert.equal(gladys.fake.sceneEvents.length, 7, 'retried every 30 s only');
  fetch.down = false;
  await advance(RETRY_MS);
  assert.deepEqual(
    gladys.fake.sceneEvents.slice(7).map((e) => e.data.state),
    ['back', 'back', 'back', 'back', 'back', 'back'],
  );
});

test('the weather is read every 30 s at most; DeviceState when the device has it', async () => {
  const { fetch, advance } = await start({ config: { poll_seconds: '2' } });
  const count = (path) => fetch.calls.filter((c) => c === `GET /api/v1/${path}`).length;
  const before = {
    weather: count('observingconditions/0/devicestate'),
    safety: count('safetymonitor/0/devicestate'),
  };
  for (let i = 0; i < 16; i += 1) await advance(2000);
  assert.equal(count('observingconditions/0/devicestate') - before.weather, 1, 'once in 32 s');
  assert.equal(count('safetymonitor/0/devicestate') - before.safety, 16, 'every 2 s');
  assert.equal(count('dome/0/devicestate'), 1, 'tried once, not implemented: property by property');
  assert.ok(count('dome/0/shutterstatus') > 5);
});

test('without discovery: the servers typed in the configuration; a silent server is reported', async () => {
  const { gladys } = await start({
    config: { discovery: false, servers: '10.0.0.9:11111, 192.168.1.30' },
    scan: [],
  });
  assert.deepEqual(gladys.fake.scans, []);
  assert.equal(gladys.fake.discoveredDevices.length, 6);
  const nothing = await start({ config: { discovery: false }, scan: [] });
  assert.match(nothing.gladys.fake.connectionStatus.message.en, /No Alpaca server yet/);
  const down = await start({ config: { discovery: false, servers: '10.0.0.9' }, scan: [] });
  assert.match(down.gladys.fake.connectionStatus.message.en, /10\.0\.0\.9:11111 does not answer/);
});

test('"Test the connection" lists the servers and their devices', async () => {
  const { gladys } = await start({ config: { servers: '10.0.0.9:11111' } });
  const ack = await gladys.fake.action('test_connection');
  const { en, fr } = ack.data.message;
  assert.match(
    en,
    /192\.168\.1\.30:11111 \(Observatory server\): Rain and cloud safety \(Safety monitor\), Boltwood weather \(Weather station\)/,
  );
  assert.match(en, /10\.0\.0\.9:11111: no answer/);
  assert.match(en, /Control is off/);
  assert.match(fr, /Roll-off roof \(Toit \/ coupole\)/);
});

test('restart: the devices are reached before any scan, nothing fires twice', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gladys-alpaca-'));
  const statePath = join(dir, 'state.json');
  const first = await start({ statePath });
  const created = first.gladys.fake.devices;
  await first.gladys.fake.shutdown();
  assert.equal(statSync(statePath).mode & 0o777, 0o600);

  const second = await start({ statePath, scan: [], devices: created });
  assert.equal(second.gladys.fake.scans.length, 1, 'scanned, found nothing');
  assert.equal(second.state(EXT('telescope', 4), 'status'), 'Tracking', 'reached from /data');
  assert.deepEqual(second.gladys.fake.sceneEvents, []);
});

test('the widgets: the observatory and the device list', async () => {
  const { gladys } = await start({ config: { allow_control: true } });
  const observatory = (await gladys.fake.widgetGet('observatory', { language: 'fr' })).data.content;
  assert.deepEqual(
    observatory.components.map((c) => c.type),
    ['value', 'value', 'value', 'value', 'value', 'status', 'button', 'button'],
  );
  assert.deepEqual(
    observatory.components.find((c) => c.type === 'status').items.map((i) => [i.label, i.value]),
    [
      ['Sécurité', 'Sûr'],
      ['Toit', 'Fermé'],
      ['Télescope', 'Suivi en cours'],
      ['Cache', 'Fermé'],
    ],
  );
  const toast = await gladys.fake.widgetAction('observatory', 'open_roof');
  assert.match(toast.data.message.en, /The roof is opening/);
  const devices = (await gladys.fake.widgetGet('devices', { language: 'en' })).data.content;
  assert.equal(devices.components.find((c) => c.type === 'card-list').items.length, 6);
  const scan = await gladys.fake.widgetAction('devices', 'scan');
  assert.match(scan.data.message.en, /1 server\(s\), 6 device\(s\) found/);
});
