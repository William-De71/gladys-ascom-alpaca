// -----------------------------------------------------------------------------
// Scene triggers and actions of the ASCOM Alpaca integration.
//
// Triggers (one event per transition, compared with the snapshot kept in
// /data, so a restart never fires twice; the first reading is the baseline):
//   - shutter_error       a roof, dome shutter or cover goes into the Error state;
//   - connection_changed  a device stops answering (lost) or answers again (back).
// Safe / unsafe, open / closed, temperatures… are states: the device features
// already trigger the scenes ("when the safety monitor says unsafe").
//
// Actions: secure the observatory (park, close, cover), park, unpark.
// The keys, fields, options, variables and outputs are forever.
// -----------------------------------------------------------------------------

import { stateName } from './alpaca.js';

const TRIGGERS = { SHUTTER_ERROR: 'shutter_error', CONNECTION_CHANGED: 'connection_changed' };
const SCENE_ACTIONS = { SECURE: 'secure_observatory', PARK: 'park', UNPARK: 'unpark' };
const CONNECTION = { LOST: 'lost', BACK: 'back' };

/**
 * @description The scene events of a device between two readings.
 * @param {object|null} before - The previous snapshot (null: none yet).
 * @param {object} model - The device model, with `reachable`, `state`, `error`.
 * @param {object} context - `{ device: external id, name }`.
 * @returns {{snapshot: object, events: Array<{key: string, data: object}>}} The
 *   new snapshot and the events.
 */
function detectEvents(before, model, { device, name }) {
  const shutter = model.type === 'dome' ? stateName('shutter', model.state?.shutter ?? null) : null;
  const cover =
    model.type === 'covercalibrator' ? stateName('cover', model.state?.cover ?? null) : null;
  const snapshot = {
    reachable: Boolean(model.reachable),
    shutter: model.reachable ? shutter : (before?.shutter ?? null),
    cover: model.reachable ? cover : (before?.cover ?? null),
  };
  const events = [];
  if (!before) return { snapshot, events };
  const common = { device, device_name: String(name ?? '').slice(0, 100) };
  if (before.reachable !== snapshot.reachable) {
    events.push({
      key: TRIGGERS.CONNECTION_CHANGED,
      data: {
        ...common,
        state: snapshot.reachable ? CONNECTION.BACK : CONNECTION.LOST,
        error: snapshot.reachable ? '' : String(model.error ?? '').slice(0, 300),
      },
    });
  }
  if (model.reachable && shutter === 'error' && before.shutter !== 'error') {
    events.push({ key: TRIGGERS.SHUTTER_ERROR, data: { ...common, kind: 'roof' } });
  }
  if (model.reachable && cover === 'error' && before.cover !== 'error') {
    events.push({ key: TRIGGERS.SHUTTER_ERROR, data: { ...common, kind: 'cover' } });
  }
  return { snapshot, events };
}

export { TRIGGERS, SCENE_ACTIONS, CONNECTION, detectEvents };
