// -----------------------------------------------------------------------------
// The ASCOM device types an observatory automates, and how to read and drive
// them (ASCOM Master Interface Definitions, Platform 7):
//
//   safetymonitor        IsSafe
//   observingconditions  Temperature, DewPoint, Humidity, Pressure, RainRate,
//                        WindSpeed, WindGust, WindDirection, CloudCover,
//                        SkyBrightness, SkyQuality, SkyTemperature (only the
//                        ones the device implements: 0x400 otherwise)
//   dome                 ShutterStatus (0 open, 1 closed, 2 opening,
//                        3 closing, 4 error), Azimuth, AtPark, Slewing;
//                        OpenShutter, CloseShutter, AbortSlew, Park
//                        (a roll-off roof is a Dome with a shutter)
//   telescope            AtPark, Tracking, Slewing; Park, Unpark, Tracking=
//   covercalibrator      CoverState (0 not present, 1 closed, 2 moving,
//                        3 open, 4 unknown, 5 error), CalibratorState,
//                        Brightness, MaxBrightness; OpenCover, CloseCover,
//                        HaltCover, CalibratorOn(Brightness), CalibratorOff
//   switch               MaxSwitch, GetSwitchName, CanWrite, MinSwitchValue,
//                        MaxSwitchValue, SwitchStep, GetSwitchValue;
//                        SetSwitch(Id, State), SetSwitchValue(Id, Value)
//
// Capabilities are read once (discovery) and kept; the state is read at each
// reading, through DeviceState when the device has it (one request), else
// property by property. Cameras, focusers, filter wheels and rotators belong
// to the imaging software, not to home automation: they are not offered.
// -----------------------------------------------------------------------------

import { AlpacaError, HttpError } from './alpaca-api.js';

const SUPPORTED_TYPES = [
  'safetymonitor',
  'observingconditions',
  'dome',
  'telescope',
  'covercalibrator',
  'switch',
];

// ObservingConditions: property → feature key (units of the ASCOM spec).
const CONDITIONS = {
  temperature: 'temperature',
  dewpoint: 'dew_point',
  humidity: 'humidity',
  pressure: 'pressure',
  rainrate: 'rain_rate',
  windspeed: 'wind_speed',
  windgust: 'wind_gust',
  winddirection: 'wind_direction',
  cloudcover: 'cloud_cover',
  skybrightness: 'sky_brightness',
  skyquality: 'sky_quality',
  skytemperature: 'sky_temperature',
};

const SHUTTER = ['open', 'closed', 'opening', 'closing', 'error'];
const COVER = ['not_present', 'closed', 'moving', 'open', 'unknown', 'error'];
const CALIBRATOR_NOT_PRESENT = 0;
const MAX_SWITCHES = 32;

/**
 * @description Whether an error means "this member does not exist here".
 * @param {Error} err - The error.
 * @returns {boolean} Missing.
 */
const isMissing = (err) =>
  (err instanceof AlpacaError && (err.notImplemented || err.number === 0x40c)) ||
  (err instanceof HttpError && (err.status === 400 || err.status === 404));

/**
 * @description Read a property, null when the device does not implement it.
 * @param {object} api - The client.
 * @param {object} device - `{ server, type, number }`.
 * @param {string} property - The property.
 * @param {object} [params] - Parameters.
 * @returns {Promise<unknown>} The value, or null.
 */
async function optional(api, device, property, params) {
  try {
    return await api.get(device, property, params);
  } catch (err) {
    if (isMissing(err)) return null;
    throw err;
  }
}

const bool = (value) => value === true || value === 'True' || value === 'true';
const num = (value) =>
  value === null || value === undefined || value === ''
    ? null
    : Number.isFinite(Number(value))
      ? Number(value)
      : null;

/**
 * @description Connect the device when it is not (reading needs it). Never
 * disconnects: other clients (the imaging software) share the device.
 * @param {object} api - The client.
 * @param {object} device - The device.
 * @returns {Promise<void>} Done.
 */
async function ensureConnected(api, device) {
  const connected = await api.get(device, 'connected');
  if (!bool(connected)) await api.put(device, 'connected', { Connected: true });
}

/**
 * @description What a device can do (read once, at discovery).
 * @param {object} api - The client.
 * @param {object} device - `{ server, type, number }`.
 * @returns {Promise<object>} The capabilities.
 */
async function probe(api, device) {
  await ensureConnected(api, device);
  const info = {
    interfaceVersion: num(await optional(api, device, 'interfaceversion')),
    driver: String((await optional(api, device, 'driverinfo')) ?? '').slice(0, 200),
  };
  switch (device.type) {
    case 'safetymonitor':
      return info;
    case 'observingconditions': {
      const conditions = [];
      for (const property of Object.keys(CONDITIONS)) {
        if ((await optional(api, device, property)) !== null) conditions.push(property);
      }
      return { ...info, conditions };
    }
    case 'dome':
      return {
        ...info,
        canSetShutter: bool(await optional(api, device, 'cansetshutter')),
        canPark: bool(await optional(api, device, 'canpark')),
        hasAzimuth:
          bool(await optional(api, device, 'cansetazimuth')) ||
          num(await optional(api, device, 'azimuth')) !== null,
      };
    case 'telescope':
      return {
        ...info,
        canPark: bool(await optional(api, device, 'canpark')),
        canUnpark: bool(await optional(api, device, 'canunpark')),
        canSetTracking: bool(await optional(api, device, 'cansettracking')),
      };
    case 'covercalibrator': {
      const cover = num(await optional(api, device, 'coverstate'));
      const calibrator = num(await optional(api, device, 'calibratorstate'));
      const hasCalibrator = calibrator !== null && calibrator !== CALIBRATOR_NOT_PRESENT;
      return {
        ...info,
        hasCover: cover !== null && cover !== 0,
        hasCalibrator,
        maxBrightness: hasCalibrator
          ? Math.max(1, num(await optional(api, device, 'maxbrightness')) ?? 1)
          : 0,
      };
    }
    case 'switch': {
      const count = Math.min(
        MAX_SWITCHES,
        Math.max(0, num(await api.get(device, 'maxswitch')) ?? 0),
      );
      const switches = [];
      for (let id = 0; id < count; id += 1) {
        const params = { Id: id };
        const min = num(await optional(api, device, 'minswitchvalue', params)) ?? 0;
        const max = num(await optional(api, device, 'maxswitchvalue', params)) ?? 1;
        switches.push({
          id,
          name: String(
            (await optional(api, device, 'getswitchname', params)) ?? `Switch ${id}`,
          ).slice(0, 80),
          canWrite: bool(await optional(api, device, 'canwrite', params)),
          min,
          max: max > min ? max : min + 1,
          step: num(await optional(api, device, 'switchstep', params)) ?? 1,
        });
      }
      return { ...info, switches };
    }
    default:
      throw new Error(`Unsupported device type ${device.type}`);
  }
}

/**
 * @description Whether a switch is a plain on / off.
 * @param {object} item - A switch of the capabilities.
 * @returns {boolean} Boolean.
 */
const isBoolean = (item) => item.min === 0 && item.max === 1;

/**
 * @description The operational state of a device.
 * @param {object} api - The client.
 * @param {object} device - `{ server, type, number }`.
 * @param {object} caps - Its capabilities.
 * @param {object} [memo] - `{ deviceState: boolean|undefined }`, per device:
 *   whether DeviceState works (tried once).
 * @returns {Promise<object>} The state.
 */
async function readState(api, device, caps, memo = {}) {
  let known = {};
  if (memo.deviceState !== false && device.type !== 'switch') {
    try {
      known = await api.deviceState(device);
      memo.deviceState = true;
    } catch (err) {
      if (!isMissing(err)) throw err;
      memo.deviceState = false;
    }
  }
  const value = async (property, params) =>
    property in known ? known[property] : optional(api, device, property, params);

  switch (device.type) {
    case 'safetymonitor':
      return { isSafe: bool(await value('issafe')) };
    case 'observingconditions': {
      const values = {};
      for (const property of caps.conditions ?? []) values[property] = num(await value(property));
      return { conditions: values };
    }
    case 'dome':
      return {
        shutter:
          caps.canSetShutter || 'shutterstatus' in known ? num(await value('shutterstatus')) : null,
        azimuth: caps.hasAzimuth ? num(await value('azimuth')) : null,
        atPark: bool(await value('atpark')),
        slewing: bool(await value('slewing')),
      };
    case 'telescope':
      return {
        atPark: bool(await value('atpark')),
        tracking: bool(await value('tracking')),
        slewing: bool(await value('slewing')),
      };
    case 'covercalibrator':
      return {
        cover: caps.hasCover ? num(await value('coverstate')) : null,
        calibrator: caps.hasCalibrator ? num(await value('calibratorstate')) : null,
        brightness: caps.hasCalibrator ? num(await value('brightness')) : null,
      };
    case 'switch': {
      const values = {};
      for (const item of caps.switches ?? []) {
        const params = { Id: item.id };
        values[item.id] = isBoolean(item)
          ? bool(await api.get(device, 'getswitch', params))
            ? 1
            : 0
          : num(await api.get(device, 'getswitchvalue', params));
      }
      return { switches: values };
    }
    default:
      return {};
  }
}

/**
 * @description The name of a shutter or cover state.
 * @param {string} kind - shutter or cover.
 * @param {number|null} value - The ASCOM value.
 * @returns {string|null} open, closed… (null: unknown).
 */
function stateName(kind, value) {
  const list = kind === 'shutter' ? SHUTTER : COVER;
  return Number.isInteger(value) && value >= 0 && value < list.length ? list[value] : null;
}

export {
  SUPPORTED_TYPES,
  CONDITIONS,
  SHUTTER,
  COVER,
  MAX_SWITCHES,
  isMissing,
  isBoolean,
  ensureConnected,
  probe,
  readState,
  stateName,
};
