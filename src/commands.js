// -----------------------------------------------------------------------------
// The Alpaca call of a value Gladys sets on a feature (onSetValue), and the
// calls of the "secure the observatory" action. Pure functions: the app runs
// the calls.
//
//   dome shutter            1 → OpenShutter, -1 → CloseShutter, 0 → AbortSlew
//   covercalibrator cover   1 → OpenCover,   -1 → CloseCover,   0 → HaltCover
//   covercalibrator calibrator  0 → CalibratorOff, n → CalibratorOn(Brightness=n)
//   telescope tracking      Tracking = true / false
//   switch switch_<id>      SetSwitch(Id, State) for an on / off switch,
//                           SetSwitchValue(Id, Value) otherwise
// -----------------------------------------------------------------------------

import { COVER_STATE } from './device.js';
import { isBoolean } from './alpaca.js';

/**
 * @description The call that sets a feature.
 * @param {object} model - The device model (`type`, `caps`).
 * @param {string} key - The feature key.
 * @param {number} value - The value Gladys sends.
 * @returns {{member: string, params: object}} The call.
 * @throws {Error} A feature without command, or a value out of range.
 */
function commandFor(model, key, value) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid value ${String(value).slice(0, 20)}`);
  const cover = (open, close, stop) => {
    if (n > 0) return { member: open, params: {} };
    if (n < 0) return { member: close, params: {} };
    return { member: stop, params: {} };
  };
  if (model.type === 'dome' && key === 'shutter')
    return cover('openshutter', 'closeshutter', 'abortslew');
  if (model.type === 'covercalibrator' && key === 'cover')
    return cover('opencover', 'closecover', 'haltcover');
  if (model.type === 'covercalibrator' && key === 'calibrator') {
    const max = model.caps?.maxBrightness ?? 0;
    if (n <= 0) return { member: 'calibratoroff', params: {} };
    return { member: 'calibratoron', params: { Brightness: Math.min(max, Math.round(n)) } };
  }
  if (model.type === 'telescope' && key === 'tracking') {
    if (!model.caps?.canSetTracking) throw new Error('This telescope cannot change its tracking');
    return { member: 'tracking', params: { Tracking: n > 0 } };
  }
  if (model.type === 'switch' && key.startsWith('switch_')) {
    const id = Number(key.slice(7));
    const item = (model.caps?.switches ?? []).find((entry) => entry.id === id);
    if (!item) throw new Error(`Unknown switch ${id}`);
    if (!item.canWrite) throw new Error(`The switch "${item.name}" is read-only`);
    if (isBoolean(item)) return { member: 'setswitch', params: { Id: id, State: n > 0 } };
    const step = item.step > 0 ? item.step : 1;
    const snapped = item.min + Math.round((n - item.min) / step) * step;
    return {
      member: 'setswitchvalue',
      params: { Id: id, Value: Math.min(item.max, Math.max(item.min, snapped)) },
    };
  }
  throw new Error(`The feature ${key} cannot be set`);
}

/**
 * @description The calls that make the observatory safe, in order: the
 * telescopes park first (a roof must never close on a raised tube), then the
 * roofs and shutters close, then the covers close and the calibrators go off.
 * @param {object[]} models - The device models (with `state`).
 * @param {object} options - What to do.
 * @param {boolean} options.parkTelescopes - Park the telescopes.
 * @param {boolean} options.closeRoofs - Close the roofs and shutters.
 * @param {boolean} options.closeCovers - Close the covers, calibrators off.
 * @returns {Array<{model: object, member: string, params: object}>} The calls.
 */
function securePlan(models, { parkTelescopes = true, closeRoofs = true, closeCovers = true } = {}) {
  const calls = [];
  if (parkTelescopes) {
    for (const model of models.filter((m) => m.type === 'telescope' && m.caps?.canPark)) {
      if (!model.state?.atPark) calls.push({ model, member: 'park', params: {} });
    }
  }
  if (closeRoofs) {
    for (const model of models.filter((m) => m.type === 'dome' && m.caps?.canSetShutter)) {
      if (model.state?.shutter !== 1) calls.push({ model, member: 'closeshutter', params: {} });
    }
  }
  if (closeCovers) {
    for (const model of models.filter((m) => m.type === 'covercalibrator')) {
      if (model.caps?.hasCalibrator && model.state?.calibrator !== 1) {
        calls.push({ model, member: 'calibratoroff', params: {} });
      }
      if (model.caps?.hasCover && model.state?.cover !== 1)
        calls.push({ model, member: 'closecover', params: {} });
    }
  }
  return calls;
}

export { COVER_STATE, commandFor, securePlan };
