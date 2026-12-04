// The device model: capabilities, readings, DeviceState or property by
// property, a device not connected.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAlpacaApi } from '../src/alpaca-api.js';
import { probe, readState, stateName, isBoolean, SUPPORTED_TYPES } from '../src/alpaca.js';
import { fakeObservatory, SERVER } from './helpers/observatory.js';

const device = (type, number = 0) => ({ server: SERVER, type, number });

test('six device types for an observatory; cameras and focusers stay with the imaging software', () => {
  assert.deepEqual(SUPPORTED_TYPES, [
    'safetymonitor',
    'observingconditions',
    'dome',
    'telescope',
    'covercalibrator',
    'switch',
  ]);
});

test('capabilities: only the members the device implements', async () => {
  const fetch = fakeObservatory();
  const api = createAlpacaApi({ fetch });
  const weather = await probe(api, device('observingconditions'));
  assert.deepEqual(weather.conditions, [
    'temperature',
    'dewpoint',
    'humidity',
    'pressure',
    'rainrate',
    'cloudcover',
    'skybrightness',
    'skyquality',
    'skytemperature',
  ]);
  assert.deepEqual(await probe(api, device('dome')), {
    interfaceVersion: 2,
    driver: 'Roll-off roof driver',
    canSetShutter: true,
    canPark: false,
    hasAzimuth: false,
  });
  const box = await probe(api, device('switch'));
  assert.deepEqual(box.switches[2], {
    id: 2,
    name: 'Dew heater A',
    canWrite: true,
    min: 0,
    max: 100,
    step: 1,
  });
  assert.equal(isBoolean(box.switches[0]), true);
  assert.equal(isBoolean(box.switches[3]), false);
  const flat = await probe(api, device('covercalibrator'));
  assert.deepEqual([flat.hasCover, flat.hasCalibrator, flat.maxBrightness], [true, true, 255]);
});

test('a device not connected is connected first, never disconnected', async () => {
  const fetch = fakeObservatory();
  const api = createAlpacaApi({ fetch });
  assert.equal(fetch.devices['dome/0'].connected, false);
  await probe(api, device('dome'));
  assert.equal(fetch.devices['dome/0'].connected, true);
  assert.deepEqual(
    fetch.puts.map((p) => [p.device, p.member, p.params.connected]),
    [['dome/0', 'connected', 'True']],
  );
});

test('readings: DeviceState in one request when the device has it, else property by property', async () => {
  const fetch = fakeObservatory();
  const api = createAlpacaApi({ fetch });
  const memo = {};
  const caps = await probe(api, device('telescope'));
  fetch.calls.length = 0;
  assert.deepEqual(await readState(api, device('telescope'), caps, memo), {
    atPark: false,
    tracking: true,
    slewing: false,
  });
  assert.deepEqual(fetch.calls, ['GET /api/v1/telescope/0/devicestate']);
  assert.equal(memo.deviceState, true);

  const roofMemo = {};
  const roofCaps = await probe(api, device('dome'));
  await readState(api, device('dome'), roofCaps, roofMemo);
  assert.equal(roofMemo.deviceState, false);
  fetch.calls.length = 0;
  assert.deepEqual(await readState(api, device('dome'), roofCaps, roofMemo), {
    shutter: 1,
    azimuth: null,
    atPark: false,
    slewing: false,
  });
  assert.ok(!fetch.calls.some((c) => c.includes('devicestate')), 'never tried again');

  const boxCaps = await probe(api, device('switch'));
  assert.deepEqual(await readState(api, device('switch'), boxCaps, {}), {
    switches: { 0: 1, 1: 0, 2: 40, 3: 12.6 },
  });
  const safety = await readState(api, device('safetymonitor'), {}, {});
  assert.deepEqual(safety, { isSafe: true });
});

test('state names of the ASCOM enumerations', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, null].map((v) => stateName('shutter', v)),
    ['open', 'closed', 'opening', 'closing', 'error', null, null],
  );
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((v) => stateName('cover', v)),
    ['not_present', 'closed', 'moving', 'open', 'unknown', 'error', null],
  );
});
