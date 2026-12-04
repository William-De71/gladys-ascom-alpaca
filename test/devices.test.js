// The Gladys devices of each Alpaca type: features, the fields Discovery
// requires, category / type pairs, units, states.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
} from '@gladysassistant/integration-sdk';
import {
  buildDevice,
  buildStates,
  featuresOf,
  coverValue,
  telescopeStatus,
  deviceName,
} from '../src/device.js';
import { LANGUAGES } from '../src/i18n.js';
import { MODELS } from './helpers/models.js';

const gladys = {
  externalIds: (type, id) => ({
    device: `ext:t:${type}:${id}`,
    feature: (key) => `ext:t:${type}:${id}:${key}`,
  }),
};
const known = (object) =>
  new Set(Object.values(object).flatMap((v) => (typeof v === 'object' ? Object.values(v) : [v])));
const keys = (model) => featuresOf(model).map((f) => f.key);

test('every feature of every type has what Gladys requires, never polled', () => {
  for (const model of Object.values(MODELS)) {
    const device = buildDevice(gladys, model, 'en');
    assert.equal(device.should_poll, false);
    assert.equal(device.poll_frequency, undefined);
    assert.ok(device.features.length > 0, model.type);
    for (const feature of device.features) {
      for (const key of ['min', 'max', 'read_only', 'has_feedback'])
        assert.notEqual(feature[key], undefined, `${feature.external_id}.${key}`);
      assert.ok(known(CATEGORIES).has(feature.category), feature.category);
      assert.ok(known(TYPES).has(feature.type), feature.type);
      assert.ok(
        feature.max > feature.min || feature.category === CATEGORIES.TEXT,
        feature.external_id,
      );
      assert.ok(feature.name.length > 0 && feature.name.length <= 100);
    }
  }
});

test('the features of each type', () => {
  assert.deepEqual(keys(MODELS.safety), ['safe']);
  assert.deepEqual(keys(MODELS.weather), [
    'temperature',
    'dew_point',
    'humidity',
    'pressure',
    'cloud_cover',
    'sky_quality',
    'sky_temperature',
  ]);
  assert.deepEqual(keys(MODELS.roof), ['shutter', 'roof_closed', 'shutter_status']);
  assert.deepEqual(keys({ ...MODELS.roof, caps: { canSetShutter: false, hasAzimuth: true } }), [
    'azimuth',
  ]);
  assert.deepEqual(keys(MODELS.mount), ['status', 'tracking']);
  assert.deepEqual(keys(MODELS.flat), ['cover', 'cover_status', 'calibrator']);
  assert.deepEqual(
    keys({ ...MODELS.flat, caps: { hasCover: false, hasCalibrator: true, maxBrightness: 10 } }),
    ['calibrator'],
  );
  assert.deepEqual(keys(MODELS.box), ['switch_0', 'switch_1', 'switch_2']);
});

test('category / type pairs and units', () => {
  const pick = (model, key) =>
    buildDevice(gladys, model, 'en').features.find((f) => f.external_id.endsWith(`:${key}`));
  const pairs = (model, key) => {
    const f = pick(model, key);
    return [f.category, f.type, f.unit, f.min, f.max, f.read_only];
  };
  assert.deepEqual(pairs(MODELS.safety, 'safe'), ['risk', 'integer', undefined, 0, 3, true]);
  assert.deepEqual(pairs(MODELS.weather, 'temperature'), [
    'temperature-sensor',
    'decimal',
    'celsius',
    -60,
    60,
    true,
  ]);
  assert.deepEqual(pairs(MODELS.weather, 'pressure'), [
    'pressure-sensor',
    'decimal',
    'hPa',
    300,
    1100,
    true,
  ]);
  assert.deepEqual(pairs(MODELS.weather, 'cloud_cover'), [
    'counter-sensor',
    'decimal',
    undefined,
    0,
    100,
    true,
  ]);
  assert.deepEqual(pairs(MODELS.roof, 'shutter'), ['shutter', 'state', undefined, -1, 1, false]);
  assert.deepEqual(pairs(MODELS.roof, 'roof_closed'), [
    'opening-sensor',
    'binary',
    undefined,
    0,
    1,
    true,
  ]);
  assert.deepEqual(pairs(MODELS.mount, 'tracking'), ['switch', 'binary', undefined, 0, 1, false]);
  assert.deepEqual(pairs({ ...MODELS.mount, caps: { canSetTracking: false } }, 'tracking'), [
    'switch',
    'binary',
    undefined,
    0,
    1,
    true,
  ]);
  assert.deepEqual(pairs(MODELS.flat, 'calibrator'), [
    'switch',
    'dimmer',
    undefined,
    0,
    255,
    false,
  ]);
  assert.deepEqual(pairs(MODELS.box, 'switch_0'), ['switch', 'binary', undefined, 0, 1, false]);
  assert.deepEqual(pairs(MODELS.box, 'switch_1'), ['switch', 'dimmer', undefined, 0, 100, false]);
  assert.deepEqual(pairs(MODELS.box, 'switch_2'), [
    'counter-sensor',
    'decimal',
    undefined,
    0,
    15,
    true,
  ]);
  assert.equal(pick(MODELS.box, 'switch_1').name, 'Dew heater A', 'the name the device gives');
});

test('ids: the UniqueID, else where the device is; params to reach it', () => {
  const device = buildDevice(gladys, MODELS.roof, 'fr');
  assert.equal(device.external_id, 'ext:t:dome:a1b2-c3');
  assert.equal(device.name, 'Roll-off roof');
  assert.equal(device.model, 'ASCOM Toit / coupole');
  const anonymous = buildDevice(gladys, { ...MODELS.roof, uniqueId: '', name: '' }, 'fr');
  assert.equal(anonymous.external_id, 'ext:t:dome:192.168.1.30%3A11111%3A0');
  assert.equal(anonymous.name, 'Toit / coupole 0');
  assert.equal(deviceName({ ...MODELS.mount, name: '' }, 'de'), 'Teleskopmontierung 0');
});

test('states: risk 0 or 3, covers 1 / -1 / 0, texts in the language', () => {
  const states = (model, state, language = 'en') =>
    Object.fromEntries(
      buildStates(gladys, { ...model, state }, language).map((s) => [
        s.device_feature_external_id.split(':').pop(),
        s.state ?? s.text,
      ]),
    );
  assert.deepEqual(states(MODELS.safety, { isSafe: false }), { safe: 3 });
  assert.deepEqual(states(MODELS.roof, { shutter: 2 }, 'fr'), {
    shutter: 0,
    roof_closed: 0,
    shutter_status: 'Ouverture…',
  });
  assert.deepEqual(states(MODELS.roof, { shutter: 1 }), {
    shutter: -1,
    roof_closed: 1,
    shutter_status: 'Closed',
  });
  assert.deepEqual(states(MODELS.roof, { shutter: null }), {});
  assert.deepEqual(states(MODELS.mount, { atPark: true, tracking: false, slewing: false }, 'es'), {
    status: 'Aparcado',
    tracking: 0,
  });
  assert.deepEqual(states(MODELS.flat, { cover: 3, calibrator: 3, brightness: 120 }), {
    cover: 1,
    cover_status: 'Open',
    calibrator: 120,
  });
  assert.deepEqual(states(MODELS.flat, { cover: 5, calibrator: 1, brightness: 120 }), {
    cover: 0,
    cover_status: 'Error',
    calibrator: 0,
  });
  assert.deepEqual(states(MODELS.weather, { conditions: { temperature: 8.4, humidity: null } }), {
    temperature: 8.4,
  });
  assert.deepEqual(buildStates(gladys, { ...MODELS.box, state: null }, 'en'), []);
  for (const language of LANGUAGES) {
    for (const name of ['parked', 'slewing', 'tracking', 'idle']) {
      assert.ok(
        states(
          MODELS.mount,
          { atPark: name === 'parked', slewing: name === 'slewing', tracking: name === 'tracking' },
          language,
        ).status.length <= 40,
      );
    }
  }
});

test('helpers', () => {
  assert.deepEqual(['open', 'closed', 'opening', 'error', null].map(coverValue), [
    1,
    -1,
    0,
    0,
    null,
  ]);
  assert.equal(telescopeStatus({ atPark: false, slewing: true, tracking: true }), 'slewing');
  assert.equal(telescopeStatus({}), 'idle');
});
