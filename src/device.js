// -----------------------------------------------------------------------------
// One Gladys device per ASCOM Alpaca device, with only the features it has:
//
//   type                 key                category / type                 unit
//   safetymonitor        safe               risk / integer                  -   0 safe, 3 unsafe
//   observingconditions  temperature,       temperature-sensor / decimal    °C
//                        dew_point, sky_temperature
//                        humidity           humidity-sensor / decimal       %
//                        pressure           pressure-sensor / decimal       hPa
//                        rain_rate          precipitation-sensor / decimal  mm/h
//                        wind_speed, wind_gust  speed-sensor / decimal      m/s
//                        wind_direction     angle-sensor / decimal          degree
//                        sky_brightness     light-sensor / decimal          lux
//                        cloud_cover, sky_quality  counter-sensor / decimal  -   % and mag/arcsec²
//   dome                 shutter            shutter / state                 -   1 open, -1 close, 0 stop
//                        roof_closed        opening-sensor / binary         -   1 closed
//                        shutter_status     text / text                     -
//                        azimuth            angle-sensor / decimal          degree
//   telescope            status             text / text                     -   parked, slewing…
//                        tracking           switch / binary                 -
//   covercalibrator      cover              shutter / state                 -
//                        cover_status       text / text                     -
//                        calibrator         switch / dimmer                 -   0 off … MaxBrightness
//   switch               switch_<id>        switch / binary or dimmer (writable),
//                                           switch / binary or counter-sensor (read-only)
//
// The ASCOM units are those of the spec (°C, hPa, m/s, mm/h…). The external
// id comes from the UniqueID the server gives each device (stable across IP
// changes); the feature keys, categories, types, units and bounds are forever
// (the Discovery "Update" button compares them): see test/structure.test.js.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { CONDITIONS, isBoolean, stateName } from './alpaca.js';
import { t } from './i18n.js';

const COVER_STATE = { OPEN: 1, STOP: 0, CLOSE: -1 };
const RISK = { SAFE: 0, UNSAFE: 3 };

const readOnly = { read_only: true, has_feedback: false };
const writable = { read_only: false, has_feedback: true };
const text = { category: CATEGORIES.TEXT, type: TYPES.TEXT.TEXT, min: 0, max: 0, ...readOnly };
const decimal = (category, unit, min, max) => ({
  category,
  type: TYPES.SENSOR.DECIMAL,
  ...(unit ? { unit } : {}),
  min,
  max,
  ...readOnly,
});
const temperature = decimal(CATEGORIES.TEMPERATURE_SENSOR, UNITS.CELSIUS, -60, 60);

// ObservingConditions property → feature fields.
const CONDITION_FEATURES = {
  temperature,
  dewpoint: temperature,
  skytemperature: temperature,
  humidity: decimal(CATEGORIES.HUMIDITY_SENSOR, UNITS.PERCENT, 0, 100),
  pressure: decimal(CATEGORIES.PRESSURE_SENSOR, UNITS.HECTO_PASCAL, 300, 1100),
  rainrate: decimal(CATEGORIES.PRECIPITATION_SENSOR, UNITS.MILLIMETER_PER_HOUR, 0, 500),
  windspeed: decimal(CATEGORIES.SPEED_SENSOR, UNITS.METER_PER_SECOND, 0, 100),
  windgust: decimal(CATEGORIES.SPEED_SENSOR, UNITS.METER_PER_SECOND, 0, 100),
  winddirection: decimal(CATEGORIES.ANGLE_SENSOR, UNITS.DEGREE, 0, 360),
  // Gladys accepts no unit on a counter sensor: the name says % and mag/arcsec².
  cloudcover: decimal(CATEGORIES.COUNTER_SENSOR, null, 0, 100),
  skybrightness: decimal(CATEGORIES.LIGHT_SENSOR, UNITS.LUX, 0, 200000),
  skyquality: decimal(CATEGORIES.COUNTER_SENSOR, null, 0, 30),
};

const coverFeature = {
  category: CATEGORIES.SHUTTER,
  type: TYPES.SHUTTER.STATE,
  min: COVER_STATE.CLOSE,
  max: COVER_STATE.OPEN,
  ...writable,
};

/**
 * @description The shutter feature value of an ASCOM state name.
 * @param {string|null} name - open, closed, moving…
 * @returns {number|null} 1 open, -1 closed, 0 moving or in error.
 */
function coverValue(name) {
  if (name === 'open') return COVER_STATE.OPEN;
  if (name === 'closed') return COVER_STATE.CLOSE;
  if (name === null) return null;
  return COVER_STATE.STOP;
}

/**
 * @description The status of a telescope in one word.
 * @param {object} state - `{ atPark, slewing, tracking }`.
 * @returns {string} parked, slewing, tracking or idle.
 */
function telescopeStatus(state) {
  if (state.atPark) return 'parked';
  if (state.slewing) return 'slewing';
  if (state.tracking) return 'tracking';
  return 'idle';
}

/**
 * @description The features of a device: `{ key, name?, value(state, language), ...fields }`.
 * @param {object} model - `{ type, caps }`.
 * @returns {object[]} The features, in order.
 */
function featuresOf(model) {
  const caps = model.caps ?? {};
  switch (model.type) {
    case 'safetymonitor':
      return [
        {
          key: 'safe',
          category: CATEGORIES.RISK,
          type: TYPES.RISK.INTEGER,
          min: RISK.SAFE,
          max: RISK.UNSAFE,
          ...readOnly,
          value: (s) => (s.isSafe === undefined ? null : s.isSafe ? RISK.SAFE : RISK.UNSAFE),
        },
      ];
    case 'observingconditions':
      return Object.keys(CONDITIONS)
        .filter((property) => (caps.conditions ?? []).includes(property))
        .map((property) => ({
          key: CONDITIONS[property],
          ...CONDITION_FEATURES[property],
          value: (s) => s.conditions?.[property] ?? null,
        }));
    case 'dome': {
      const list = [];
      if (caps.canSetShutter) {
        list.push(
          {
            key: 'shutter',
            ...coverFeature,
            value: (s) => coverValue(stateName('shutter', s.shutter)),
          },
          {
            key: 'roof_closed',
            category: CATEGORIES.OPENING_SENSOR,
            type: TYPES.SENSOR.BINARY,
            min: 0,
            max: 1,
            ...readOnly,
            value: (s) =>
              stateName('shutter', s.shutter) === null ? null : s.shutter === 1 ? 1 : 0,
          },
          {
            key: 'shutter_status',
            ...text,
            value: (s, language) => {
              const name = stateName('shutter', s.shutter);
              return name ? t(`shutter_${name}`, language) : null;
            },
          },
        );
      }
      if (caps.hasAzimuth) {
        list.push({
          key: 'azimuth',
          ...decimal(CATEGORIES.ANGLE_SENSOR, UNITS.DEGREE, 0, 360),
          value: (s) => s.azimuth ?? null,
        });
      }
      return list;
    }
    case 'telescope':
      return [
        {
          key: 'status',
          ...text,
          value: (s, language) =>
            s.atPark === undefined ? null : t(`telescope_${telescopeStatus(s)}`, language),
        },
        {
          key: 'tracking',
          category: CATEGORIES.SWITCH,
          type: TYPES.SWITCH.BINARY,
          min: 0,
          max: 1,
          ...(caps.canSetTracking ? writable : readOnly),
          value: (s) => (s.tracking === undefined ? null : s.tracking ? 1 : 0),
        },
      ];
    case 'covercalibrator': {
      const list = [];
      if (caps.hasCover) {
        list.push(
          { key: 'cover', ...coverFeature, value: (s) => coverValue(stateName('cover', s.cover)) },
          {
            key: 'cover_status',
            ...text,
            value: (s, language) => {
              const name = stateName('cover', s.cover);
              return name ? t(`cover_${name}`, language) : null;
            },
          },
        );
      }
      if (caps.hasCalibrator) {
        list.push({
          key: 'calibrator',
          category: CATEGORIES.SWITCH,
          type: TYPES.SWITCH.DIMMER,
          min: 0,
          max: caps.maxBrightness,
          ...writable,
          // CalibratorState 1 = off: the brightness Gladys shows is then 0.
          value: (s) =>
            s.calibrator === null || s.calibrator === undefined
              ? null
              : s.calibrator === 1
                ? 0
                : (s.brightness ?? 0),
        });
      }
      return list;
    }
    case 'switch':
      return (caps.switches ?? []).map((item) => {
        const fields = isBoolean(item)
          ? { category: CATEGORIES.SWITCH, type: TYPES.SWITCH.BINARY, min: 0, max: 1 }
          : item.canWrite
            ? {
                category: CATEGORIES.SWITCH,
                type: TYPES.SWITCH.DIMMER,
                min: item.min,
                max: item.max,
              }
            : {
                category: CATEGORIES.COUNTER_SENSOR,
                type: TYPES.SENSOR.DECIMAL,
                min: item.min,
                max: item.max,
              };
        return {
          key: `switch_${item.id}`,
          name: item.name,
          ...fields,
          ...(item.canWrite ? writable : readOnly),
          value: (s) => s.switches?.[item.id] ?? null,
        };
      });
    default:
      return [];
  }
}

/**
 * @description The ids of a device: from the UniqueID of the server, else
 * from where it is (an older server without UniqueID).
 * @param {object} gladys - The Gladys client (externalIds).
 * @param {object} model - `{ type, uniqueId, server, number }`.
 * @returns {{ device: string, feature: Function }} The ids.
 */
function idsOf(gladys, model) {
  const id = model.uniqueId || `${model.server.host}:${model.server.port}:${model.number}`;
  return gladys.externalIds(model.type, encodeURIComponent(id.toLowerCase()));
}

/**
 * @description The name of a device in Gladys.
 * @param {object} model - The model.
 * @param {string} language - The language.
 * @returns {string} The name.
 */
const deviceName = (model, language = 'en') =>
  (model.name || `${t(`type_${model.type}`, language)} ${model.number}`).slice(0, 100);

/**
 * @description The Discovery payload of a device.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - The model.
 * @param {string} language - Language of the feature names.
 * @returns {object} The device.
 */
function buildDevice(gladys, model, language = 'en') {
  const ids = idsOf(gladys, model);
  return {
    name: deviceName(model, language),
    external_id: ids.device,
    model: `ASCOM ${t(`type_${model.type}`, language)}`.slice(0, 100),
    should_poll: false,
    params: [
      { name: 'ALPACA_HOST', value: model.server.host },
      { name: 'ALPACA_PORT', value: String(model.server.port) },
      { name: 'ALPACA_TYPE', value: model.type },
      { name: 'ALPACA_NUMBER', value: String(model.number) },
      { name: 'ALPACA_UNIQUE_ID', value: model.uniqueId || '' },
    ],
    features: featuresOf(model).map((feature) => {
      // eslint-disable-next-line no-unused-vars
      const { key, value, name, ...fields } = feature;
      return {
        ...fields,
        name: (name ?? t(`feature_${key}`, language)).slice(0, 100),
        external_id: ids.feature(key),
      };
    }),
  };
}

/**
 * @description The states of a device.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - The model, with its `state`.
 * @param {string} language - Language of the text features.
 * @returns {Array<{device_feature_external_id: string, state?: number, text?: string}>} The states.
 */
function buildStates(gladys, model, language = 'en') {
  if (!model.state) return [];
  const ids = idsOf(gladys, model);
  return featuresOf(model).flatMap((feature) => {
    const state = feature.value(model.state, language);
    if (
      state === null ||
      state === undefined ||
      (typeof state === 'number' && !Number.isFinite(state))
    )
      return [];
    const id = ids.feature(feature.key);
    return [
      typeof state === 'string'
        ? { device_feature_external_id: id, text: state.slice(0, 200) }
        : { device_feature_external_id: id, state },
    ];
  });
}

export {
  COVER_STATE,
  RISK,
  featuresOf,
  coverValue,
  telescopeStatus,
  idsOf,
  deviceName,
  buildDevice,
  buildStates,
};
