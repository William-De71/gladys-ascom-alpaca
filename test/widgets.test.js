// The widgets: every content passes validateWidgetContent of the SDK, in
// every language and situation.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import {
  buildObservatoryWidget,
  buildDevicesWidget,
  WIDGET_ACTIONS,
  MAX_LIST,
} from '../src/widgets.js';
import { LANGUAGES } from '../src/i18n.js';
import { MODELS } from './helpers/models.js';

const NOW = Date.parse('2026-12-04T21:00:00Z');
const valid = (content, label) => assert.deepEqual(validateWidgetContent(content), [], label);
const types = (content) => content.components.map((c) => c.type);
const live = (model, state) => ({ ...model, reachable: true, lastSeenAt: NOW - 3000, state });
const OBSERVATORY = [
  live(MODELS.safety, { isSafe: false }),
  live(
    {
      ...MODELS.weather,
      caps: {
        conditions: [
          'temperature',
          'dewpoint',
          'humidity',
          'cloudcover',
          'skyquality',
          'windspeed',
        ],
      },
    },
    {
      conditions: {
        temperature: 6.2,
        dewpoint: 5.1,
        humidity: 93,
        cloudcover: 85,
        skyquality: 19.8,
        windspeed: 4,
      },
    },
  ),
  live(MODELS.roof, { shutter: 0 }),
  live(MODELS.mount, { atPark: false, slewing: false, tracking: true }),
  live(MODELS.flat, { cover: 3, calibrator: 1 }),
];

test('observatory: tiles of the sky, the status list, the buttons when the control is allowed', () => {
  for (const language of LANGUAGES) {
    for (const allowControl of [true, false]) {
      valid(
        buildObservatoryWidget({ models: OBSERVATORY, allowControl, language }),
        `${language} ${allowControl}`,
      );
    }
  }
  const content = buildObservatoryWidget({
    models: OBSERVATORY,
    allowControl: true,
    language: 'en',
  });
  assert.deepEqual(
    types(content),
    ['value', 'value', 'value', 'value', 'value', 'status', 'button', 'button'],
    'the humidity tile gives way to the buttons',
  );
  const tiles = Object.fromEntries(
    content.components
      .filter((c) => c.type === 'value')
      .map((c) => [c.label, [c.value, c.unit, c.color]]),
  );
  assert.deepEqual(tiles, {
    Clouds: [85, '%', 'warning'],
    'Sky quality': [19.8, 'mag', undefined],
    Temperature: [6.2, '°C', undefined],
    'Dew margin': [1.1, '°C', 'warning'],
    Wind: [14.4, 'km/h', undefined],
  });
  assert.deepEqual(
    content.components
      .find((c) => c.type === 'status')
      .items.map((i) => [i.label, i.value, i.color]),
    [
      ['Safety', 'Unsafe', 'danger'],
      ['Roof', 'Open', 'success'],
      ['Telescope', 'Tracking', 'success'],
      ['Cover', 'Open', 'success'],
    ],
  );
  assert.deepEqual(
    content.components
      .filter((c) => c.type === 'button')
      .map((c) => [c.action.key, c.action.confirm]),
    [
      [WIDGET_ACTIONS.CLOSE_ROOF, true],
      [WIDGET_ACTIONS.SECURE, true],
    ],
  );
  const us = buildObservatoryWidget({
    models: OBSERVATORY,
    allowControl: false,
    language: 'en',
    units: 'us',
  });
  const usTiles = us.components.filter((c) => c.type === 'value');
  assert.deepEqual(
    [usTiles[2].value, usTiles[2].unit, usTiles[3].value, usTiles[4].unit],
    [43.2, '°F', 2, 'mph'],
  );
  assert.equal(us.components.at(-1).variant, 'caption', 'control off: a caption, no button');
});

test('observatory: silent devices, nothing yet', () => {
  const silent = OBSERVATORY.map((m) => ({ ...m, reachable: false }));
  for (const language of LANGUAGES)
    valid(buildObservatoryWidget({ models: silent, allowControl: true, language }), language);
  const content = buildObservatoryWidget({ models: silent, allowControl: true, language: 'de' });
  assert.ok(
    content.components
      .find((c) => c.type === 'status')
      .items.every((i) => i.value === 'Keine Antwort'),
  );
  assert.deepEqual(
    types(content).filter((t) => t === 'button').length,
    1,
    'only "Secure" when the roof is silent',
  );
  const empty = buildObservatoryWidget({ models: [], allowControl: false, language: 'fr' });
  valid(empty);
  assert.match(empty.components[0].text, /onglet Découverte/);
});

test('devices: tiles, the list with the silent ones first, "Search again"', () => {
  const models = [
    ...OBSERVATORY.slice(0, 3),
    {
      ...MODELS.box,
      reachable: false,
      error: '192.168.1.30:11111 unreachable (timeout)',
      lastSeenAt: NOW - 600000,
      caps: { ...MODELS.box.caps, driver: 'Pegasus driver', interfaceVersion: 3 },
    },
  ];
  for (const language of LANGUAGES)
    valid(buildDevicesWidget({ models, servers: 1, language, now: NOW }), language);
  const content = buildDevicesWidget({ models, servers: 1, language: 'fr', now: NOW });
  assert.deepEqual(types(content), ['value', 'value', 'card-list', 'button']);
  const [first] = content.components[2].items;
  assert.equal(first.title, 'Pegasus power box');
  assert.deepEqual(first.badge, { text: 'Muet', color: 'danger' });
  assert.equal(first.subtitle, 'Boîtier de prises · 192.168.1.30:11111');
  assert.match(
    first.description,
    /Pilote : Pegasus driver\nVersion d’interface : 3\nDernière réponse : il y a 10 min\nErreur : 192\.168\.1\.30:11111 unreachable/,
  );
  const many = Array.from({ length: 11 }, (_, i) => ({
    ...OBSERVATORY[0],
    uniqueId: `u-${i}`,
    name: `Safety ${i}`,
  }));
  const long = buildDevicesWidget({ models: many, servers: 1, language: 'en', now: NOW });
  valid(long);
  assert.equal(long.components[2].items.length, MAX_LIST);
  assert.match(long.components[3].text, /And 3 more/);
  for (const servers of [0, 1]) {
    const none = buildDevicesWidget({ models: [], servers, language: 'es', now: NOW });
    valid(none);
    assert.deepEqual(types(none), ['text', 'button']);
  }
});
