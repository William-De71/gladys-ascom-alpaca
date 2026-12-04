// The Alpaca calls of the values Gladys sets, and the "secure" plan.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandFor, securePlan } from '../src/commands.js';
import { MODELS } from './helpers/models.js';

test('roof, cover, flat panel, tracking, switches', () => {
  assert.deepEqual(commandFor(MODELS.roof, 'shutter', 1), { member: 'openshutter', params: {} });
  assert.deepEqual(commandFor(MODELS.roof, 'shutter', -1), { member: 'closeshutter', params: {} });
  assert.deepEqual(commandFor(MODELS.roof, 'shutter', 0), { member: 'abortslew', params: {} });
  assert.deepEqual(commandFor(MODELS.flat, 'cover', 1), { member: 'opencover', params: {} });
  assert.deepEqual(commandFor(MODELS.flat, 'cover', -1), { member: 'closecover', params: {} });
  assert.deepEqual(commandFor(MODELS.flat, 'cover', 0), { member: 'haltcover', params: {} });
  assert.deepEqual(commandFor(MODELS.flat, 'calibrator', 0), {
    member: 'calibratoroff',
    params: {},
  });
  assert.deepEqual(commandFor(MODELS.flat, 'calibrator', 999), {
    member: 'calibratoron',
    params: { Brightness: 255 },
  });
  assert.deepEqual(commandFor(MODELS.mount, 'tracking', 1), {
    member: 'tracking',
    params: { Tracking: true },
  });
  assert.deepEqual(commandFor(MODELS.box, 'switch_0', 0), {
    member: 'setswitch',
    params: { Id: 0, State: false },
  });
  assert.deepEqual(
    commandFor(MODELS.box, 'switch_1', 47),
    { member: 'setswitchvalue', params: { Id: 1, Value: 45 } },
    'snapped to the step of 5',
  );
  assert.deepEqual(commandFor(MODELS.box, 'switch_1', 400), {
    member: 'setswitchvalue',
    params: { Id: 1, Value: 100 },
  });
});

test('refusals: read-only switch, unknown switch, no tracking, not a command, not a number', () => {
  assert.throws(() => commandFor(MODELS.box, 'switch_2', 5), /read-only/);
  assert.throws(() => commandFor(MODELS.box, 'switch_9', 1), /Unknown switch 9/);
  assert.throws(
    () => commandFor({ ...MODELS.mount, caps: { canSetTracking: false } }, 'tracking', 1),
    /cannot change its tracking/,
  );
  assert.throws(() => commandFor(MODELS.weather, 'temperature', 1), /cannot be set/);
  assert.throws(() => commandFor(MODELS.roof, 'shutter', 'abc'), /Invalid value/);
});

test('secure: the mounts park first, then the roofs, then the covers; nothing already safe', () => {
  const models = [
    { ...MODELS.flat, state: { cover: 3, calibrator: 3 } },
    { ...MODELS.roof, state: { shutter: 0 } },
    { ...MODELS.mount, state: { atPark: false } },
  ];
  assert.deepEqual(
    securePlan(models).map((call) => `${call.model.type} ${call.member}`),
    [
      'telescope park',
      'dome closeshutter',
      'covercalibrator calibratoroff',
      'covercalibrator closecover',
    ],
  );
  assert.deepEqual(
    securePlan(models, { parkTelescopes: false, closeCovers: false }).map((call) => call.member),
    ['closeshutter'],
  );
  const safe = [
    { ...MODELS.flat, state: { cover: 1, calibrator: 1 } },
    { ...MODELS.roof, state: { shutter: 1 } },
    { ...MODELS.mount, state: { atPark: true } },
  ];
  assert.deepEqual(securePlan(safe), []);
  assert.deepEqual(
    securePlan([{ ...MODELS.mount, caps: { canPark: false }, state: {} }]),
    [],
    'a mount that cannot park',
  );
});
