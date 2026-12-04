// -----------------------------------------------------------------------------
// Dashboard widgets, built from the last readings (no request while building):
//
//   - observatory: the safety monitor, the roof or dome shutter, the
//                  telescope and the cover in a status list, the weather that
//                  matters for observing in tiles (cloud cover, sky quality,
//                  temperature, dew margin, wind, humidity), and, when the
//                  control is allowed, "Open the roof", "Close the roof",
//                  "Secure the observatory";
//   - devices:     every Alpaca device known, answering or not, its server,
//                  the details on tap, and "Search again".
//
// The content stays within the budget of the core (8 components, 1 focal,
// 2 texts, 1 status, 4 buttons) and every text exists in the four languages
// (test/widgets.test.js runs validateWidgetContent on them).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { stateName } from './alpaca.js';
import { telescopeStatus, deviceName } from './device.js';
import { t, ago } from './i18n.js';

const WIDGETS = { OBSERVATORY: 'observatory', DEVICES: 'devices' };
const WIDGET_ACTIONS = {
  OPEN_ROOF: 'open_roof',
  CLOSE_ROOF: 'close_roof',
  SECURE: 'secure',
  SCAN: 'scan',
};
const TTL_SECONDS = 15;
const MAX_LIST = 8;
const MAX_COMPONENTS = 8;
// Below this margin between the air and the dew point, the optics fog.
const DEW_MARGIN_WARNING = 2;

const isFahrenheit = (units) => units === 'us' || units === 'imperial';
const temperatureTile = (celsius, units) =>
  isFahrenheit(units)
    ? { value: Math.round(((celsius * 9) / 5 + 32) * 10) / 10, unit: '°F' }
    : { value: Math.round(celsius * 10) / 10, unit: '°C' };

const SHUTTER_COLOR = {
  open: WIDGET_COLORS.SUCCESS,
  closed: WIDGET_COLORS.NEUTRAL,
  opening: WIDGET_COLORS.INFO,
  closing: WIDGET_COLORS.INFO,
  error: WIDGET_COLORS.DANGER,
};
const COVER_COLOR = {
  ...SHUTTER_COLOR,
  moving: WIDGET_COLORS.INFO,
  unknown: WIDGET_COLORS.WARNING,
  not_present: WIDGET_COLORS.NEUTRAL,
};
const TELESCOPE_COLOR = {
  parked: WIDGET_COLORS.NEUTRAL,
  slewing: WIDGET_COLORS.INFO,
  tracking: WIDGET_COLORS.SUCCESS,
  idle: WIDGET_COLORS.WARNING,
};

/**
 * @description The status row of a device that does not answer.
 * @param {string} label - The row label.
 * @param {string} language - The language.
 * @returns {object} The row.
 */
const unreachableRow = (label, language) => ({
  label,
  value: t('unreachable', language),
  color: WIDGET_COLORS.DANGER,
});

/**
 * @description The observatory widget.
 * @param {object} options - Options.
 * @param {object[]} options.models - Every device model (with `state`, `reachable`).
 * @param {boolean} options.allowControl - The control is allowed.
 * @param {string} options.language - The language.
 * @param {string} [options.units] - metric or us.
 * @returns {object} The content.
 */
function buildObservatoryWidget({ models, allowControl, language, units = 'metric' }) {
  const first = (type) =>
    models.find((m) => m.type === type && m.reachable) ??
    models.find((m) => m.type === type) ??
    null;
  const safety = first('safetymonitor');
  const dome = first('dome');
  const telescope = first('telescope');
  const cover = models.find((m) => m.type === 'covercalibrator' && m.caps?.hasCover) ?? null;
  const weather = first('observingconditions');

  if (![safety, dome, telescope, cover, weather].some(Boolean)) {
    return {
      ttl_seconds: TTL_SECONDS,
      components: [{ type: 'text', variant: 'body', text: t('noObservatory', language) }],
    };
  }

  // The sky tiles, by priority; the budget trims the last ones.
  const tiles = [];
  const conditions = weather?.reachable ? (weather.state?.conditions ?? {}) : {};
  const has = (key) => Number.isFinite(conditions[key]);
  if (has('cloudcover')) {
    tiles.push({
      type: 'value',
      value: Math.round(conditions.cloudcover),
      unit: '%',
      label: t('tileClouds', language),
      icon: 'cloud',
      color: conditions.cloudcover >= 70 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
    });
  }
  if (has('skyquality')) {
    tiles.push({
      type: 'value',
      value: Math.round(conditions.skyquality * 10) / 10,
      unit: 'mag',
      label: t('tileSkyQuality', language),
      icon: 'star',
    });
  }
  if (has('temperature')) {
    tiles.push({
      type: 'value',
      ...temperatureTile(conditions.temperature, units),
      label: t('tileTemperature', language),
      icon: 'thermometer',
    });
  }
  if (has('temperature') && has('dewpoint')) {
    const margin = conditions.temperature - conditions.dewpoint;
    tiles.push({
      type: 'value',
      value: Math.round((isFahrenheit(units) ? (margin * 9) / 5 : margin) * 10) / 10,
      unit: isFahrenheit(units) ? '°F' : '°C',
      label: t('tileDewMargin', language),
      icon: 'droplet',
      color: margin < DEW_MARGIN_WARNING ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
    });
  }
  if (has('windspeed')) {
    tiles.push({
      type: 'value',
      value:
        Math.round(
          (isFahrenheit(units) ? conditions.windspeed * 2.23694 : conditions.windspeed * 3.6) * 10,
        ) / 10,
      unit: isFahrenheit(units) ? 'mph' : 'km/h',
      label: t('tileWind', language),
      icon: 'wind',
    });
  }
  if (has('humidity')) {
    tiles.push({
      type: 'value',
      value: Math.round(conditions.humidity),
      unit: '%',
      label: t('tileHumidity', language),
      icon: 'droplet',
    });
  }

  const rows = [];
  if (safety) {
    rows.push(
      !safety.reachable
        ? unreachableRow(t('rowSafety', language), language)
        : {
            label: t('rowSafety', language),
            value: t(safety.state?.isSafe ? 'safe' : 'unsafe', language),
            color: safety.state?.isSafe ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
          },
    );
  }
  if (dome?.caps?.canSetShutter) {
    const name = stateName('shutter', dome.state?.shutter ?? null);
    rows.push(
      !dome.reachable
        ? unreachableRow(t('rowRoof', language), language)
        : {
            label: t('rowRoof', language),
            value: name ? t(`shutter_${name}`, language) : '—',
            color: SHUTTER_COLOR[name] ?? WIDGET_COLORS.NEUTRAL,
          },
    );
  }
  if (telescope) {
    const status = telescope.state ? telescopeStatus(telescope.state) : null;
    rows.push(
      !telescope.reachable
        ? unreachableRow(t('rowTelescope', language), language)
        : {
            label: t('rowTelescope', language),
            value: status ? t(`telescope_${status}`, language) : '—',
            color: TELESCOPE_COLOR[status] ?? WIDGET_COLORS.NEUTRAL,
          },
    );
  }
  if (cover) {
    const name = stateName('cover', cover.state?.cover ?? null);
    rows.push(
      !cover.reachable
        ? unreachableRow(t('rowCover', language), language)
        : {
            label: t('rowCover', language),
            value: name ? t(`cover_${name}`, language) : '—',
            color: COVER_COLOR[name] ?? WIDGET_COLORS.NEUTRAL,
          },
    );
  }
  if (weather && !weather.reachable) rows.push(unreachableRow(t('rowWeather', language), language));
  const rest = [];
  if (rows.length > 0) rest.push({ type: 'status', items: rows });

  if (allowControl) {
    if (dome?.caps?.canSetShutter && dome.reachable) {
      const name = stateName('shutter', dome.state?.shutter ?? null);
      if (name !== 'open' && name !== 'opening') {
        rest.push({
          type: 'button',
          label: t('buttonOpenRoof', language),
          icon: 'sunrise',
          style: 'primary',
          action: { key: WIDGET_ACTIONS.OPEN_ROOF, confirm: true },
        });
      }
      if (name !== 'closed') {
        rest.push({
          type: 'button',
          label: t('buttonCloseRoof', language),
          icon: 'sunset',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.CLOSE_ROOF, confirm: true },
        });
      }
    }
    rest.push({
      type: 'button',
      label: t('buttonSecure', language),
      icon: 'shield',
      style: 'danger',
      action: { key: WIDGET_ACTIONS.SECURE, confirm: true },
    });
  } else {
    rest.push({ type: 'text', variant: 'caption', text: t('controlOff', language) });
  }
  // 8 components at most: the status and the buttons first, then the tiles.
  const components = [...tiles.slice(0, Math.max(0, MAX_COMPONENTS - rest.length)), ...rest];
  return { ttl_seconds: TTL_SECONDS, components };
}

/**
 * @description The details of a device (the detail panel).
 * @param {object} model - The model.
 * @param {object} options - `{ language, now }`.
 * @returns {string} The text.
 */
function detailsOf(model, { language, now }) {
  const line = (key, value) => `${t(key, language)}${language === 'fr' ? ' : ' : ': '}${value}`;
  const lines = [
    line('rowType', t(`type_${model.type}`, language)),
    line('rowServer', `${model.server.host}:${model.server.port}`),
    line('rowNumber', model.number),
  ];
  if (model.uniqueId) lines.push(line('rowUniqueId', model.uniqueId));
  if (model.caps?.driver) lines.push(line('rowDriver', model.caps.driver));
  if (Number.isFinite(model.caps?.interfaceVersion))
    lines.push(line('rowInterface', model.caps.interfaceVersion));
  lines.push(line('rowLastAnswer', ago(model.lastSeenAt ?? 0, now, language)));
  if (!model.reachable && model.error) lines.push(line('rowError', model.error));
  return lines.join('\n').slice(0, 2000);
}

/**
 * @description The devices widget.
 * @param {object} options - Options.
 * @param {object[]} options.models - Every device model.
 * @param {number} options.servers - Servers known.
 * @param {string} options.language - The language.
 * @param {number} options.now - Now (ms).
 * @returns {object} The content.
 */
function buildDevicesWidget({ models, servers, language, now }) {
  if (models.length === 0) {
    return {
      ttl_seconds: TTL_SECONDS,
      components: [
        {
          type: 'text',
          variant: 'body',
          text: t(servers > 0 ? 'noDevices' : 'noServers', language),
        },
        {
          type: 'button',
          label: t('buttonScan', language),
          icon: 'search',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.SCAN },
        },
      ],
    };
  }
  // The devices that do not answer first: they are what the user looks for.
  const sorted = [...models].sort(
    (a, b) =>
      Number(a.reachable) - Number(b.reachable) || deviceName(a).localeCompare(deviceName(b)),
  );
  const reachable = models.filter((m) => m.reachable).length;
  const components = [
    {
      type: 'value',
      value: reachable,
      label: t('tileAnswering', language),
      icon: 'check-circle',
      color: WIDGET_COLORS.SUCCESS,
    },
    {
      type: 'value',
      value: models.length - reachable,
      label: t('tileSilent', language),
      icon: 'alert-triangle',
      color: models.length - reachable > 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.NEUTRAL,
    },
    {
      type: 'card-list',
      display: 'list',
      items: sorted.slice(0, MAX_LIST).map((model) => ({
        title: deviceName(model, language).slice(0, 60),
        subtitle:
          `${t(`type_${model.type}`, language)} · ${model.server.host}:${model.server.port}`.slice(
            0,
            80,
          ),
        badge: model.reachable
          ? { text: t('badgeOk', language), color: WIDGET_COLORS.SUCCESS }
          : { text: t('badgeSilent', language), color: WIDGET_COLORS.DANGER },
        description: detailsOf(model, { language, now }),
      })),
    },
  ];
  if (models.length > MAX_LIST) {
    components.push({
      type: 'text',
      variant: 'caption',
      text: t('moreDevices', language, { n: models.length - MAX_LIST }),
    });
  }
  components.push({
    type: 'button',
    label: t('buttonScan', language),
    icon: 'search',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.SCAN },
  });
  return { ttl_seconds: TTL_SECONDS, components };
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  MAX_LIST,
  DEW_MARGIN_WARNING,
  buildObservatoryWidget,
  buildDevicesWidget,
  detailsOf,
};
