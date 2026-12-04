// The scene events: transitions only, never at the first reading.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectEvents, TRIGGERS } from '../src/events.js';
import { MODELS } from './helpers/models.js';

const context = { device: 'ext:roof', name: 'Roll-off roof' };

test('the first reading is the baseline', () => {
  const { snapshot, events } = detectEvents(
    null,
    { ...MODELS.roof, reachable: true, state: { shutter: 4 } },
    context,
  );
  assert.deepEqual(snapshot, { reachable: true, shutter: 'error', cover: null });
  assert.deepEqual(events, []);
});

test('a roof or a cover going into error, once', () => {
  const before = { reachable: true, shutter: 'closed', cover: null };
  const { snapshot, events } = detectEvents(
    before,
    { ...MODELS.roof, reachable: true, state: { shutter: 4 } },
    context,
  );
  assert.deepEqual(events, [
    {
      key: TRIGGERS.SHUTTER_ERROR,
      data: { device: 'ext:roof', device_name: 'Roll-off roof', kind: 'roof' },
    },
  ]);
  assert.deepEqual(
    detectEvents(snapshot, { ...MODELS.roof, reachable: true, state: { shutter: 4 } }, context)
      .events,
    [],
  );
  const cover = detectEvents(
    { reachable: true, shutter: null, cover: 'open' },
    { ...MODELS.flat, reachable: true, state: { cover: 5 } },
    context,
  );
  assert.equal(cover.events[0].data.kind, 'cover');
});

test('lost and back; the last known shutter is kept while silent', () => {
  const before = { reachable: true, shutter: 'open', cover: null };
  const lost = detectEvents(
    before,
    { ...MODELS.roof, reachable: false, error: 'ECONNREFUSED', state: { shutter: 0 } },
    context,
  );
  assert.deepEqual(lost.events, [
    {
      key: TRIGGERS.CONNECTION_CHANGED,
      data: {
        device: 'ext:roof',
        device_name: 'Roll-off roof',
        state: 'lost',
        error: 'ECONNREFUSED',
      },
    },
  ]);
  assert.equal(lost.snapshot.shutter, 'open');
  const back = detectEvents(
    lost.snapshot,
    { ...MODELS.roof, reachable: true, state: { shutter: 0 } },
    context,
  );
  assert.deepEqual(
    back.events.map((e) => [e.key, e.data.state, e.data.error]),
    [[TRIGGERS.CONNECTION_CHANGED, 'back', '']],
  );
  for (const event of [...lost.events, ...back.events]) {
    assert.ok(Object.values(event.data).every((v) => typeof v === 'string' && v.length <= 1000));
  }
});
