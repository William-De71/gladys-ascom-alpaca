import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { TRIGGERS, SCENE_ACTIONS, CONNECTION } from '../src/events.js';
import { ACTIONS } from '../src/app.js';
import { WIDGETS, WIDGET_ACTIONS } from '../src/widgets.js';
import { POLL_SECONDS, AUTO_LANGUAGE } from '../src/config.js';
import { DISCOVERY_PORT } from '../src/alpaca-api.js';
import { LANGUAGES } from '../src/i18n.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const manifest = read('../gladys-assistant-integration.json');
const pkg = read('../package.json');
const byKey = (list) => new Map(list.map((entry) => [entry.key, entry]));
const values = (field) => field.options.map((option) => option.value);
const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const REPO = 'William-De71/gladys-ascom-alpaca';

test('a device integration, in lockstep with package.json, at 0.x until 1.0.0 is decided', () => {
  assert.equal(manifest.type, 'device');
  assert.equal(manifest.name, 'ASCOM Alpaca');
  assert.equal(manifest.version, pkg.version);
  assert.match(pkg.version, /^0\./);
  assert.equal(manifest.docker_image, `ghcr.io/william-de71/gladys-ascom-alpaca:${pkg.version}`);
  assert.equal(manifest.cover_image, `https://raw.githubusercontent.com/${REPO}/main/cover.jpg`);
  assert.equal(pkg.license, 'Apache-2.0');
  assert.equal(pkg.name, 'gladys-ascom-alpaca');
});

test('local transport; the only permission is the Alpaca discovery port', () => {
  assert.deepEqual(manifest.transports, ['local']);
  assert.deepEqual(manifest.network_discovery, [
    { type: 'udp-active-broadcast', ports: [DISCOVERY_PORT] },
  ]);
  for (const key of ['location', 'network_wake', 'containers', 'webhooks'])
    assert.equal(manifest[key], undefined, key);
  for (const file of [
    'alpaca',
    'app',
    'commands',
    'device',
    'events',
    'widgets',
    'state',
    'config',
    'i18n',
  ]) {
    assert.doesNotMatch(
      source(`../src/${file}.js`),
      /fetch\(|node:https?|node:net|node:dgram/,
      file,
    );
  }
  assert.match(source('../src/app.js'), /scanNetwork\('udp-active-broadcast'/);
  assert.doesNotMatch(source('../src/app.js'), /publishTransports|GLADYS_PREFER_LOCAL/);
});

test('Gladys 5.3.0, categories, keywords; no countries', () => {
  assert.equal(manifest.gladys_version, '>=5.3.0');
  assert.deepEqual(manifest.categories, ['leisure', 'environment', 'protocols']);
  const keywords = manifest.keywords.map((keyword) => keyword.trim().toLowerCase());
  assert.ok(keywords.length >= 1 && keywords.length <= 10);
  keywords.forEach((keyword) => assert.ok(keyword.length >= 2 && keyword.length <= 30, keyword));
  assert.equal(new Set(keywords).size, keywords.length);
  assert.equal(manifest.countries, undefined);
});

test('the control of the hardware is off by default, and explained', () => {
  const config = byKey(manifest.config_schema);
  assert.deepEqual(
    [config.get('allow_control').type, config.get('allow_control').default],
    ['boolean', false],
  );
  assert.match(config.get('control_section').description.en, /By default Gladys only reads/);
  assert.match(source('../src/app.js'), /function requireControl/);
  for (const action of ['secure_observatory', 'park', 'unpark']) {
    assert.match(
      byKey(manifest.scene_actions).get(action).description.en,
      /Allow the control/,
      action,
    );
  }
});

test('declares exactly the scene triggers, actions and widgets the code handles', () => {
  const app = source('../src/app.js');
  assert.deepEqual(
    manifest.scene_triggers.map((t) => t.key),
    Object.values(TRIGGERS),
  );
  assert.deepEqual(
    manifest.scene_actions.map((a) => a.key),
    Object.values(SCENE_ACTIONS),
  );
  assert.deepEqual(
    manifest.widgets.map((w) => w.key),
    Object.values(WIDGETS),
  );
  for (const key of Object.keys(WIDGETS))
    assert.match(app, new RegExp(`onWidgetGet\\(WIDGETS\\.${key}`), key);
  assert.match(
    app,
    /Object\.values\(WIDGETS\)\.forEach\(\(key\) => gladys\.onWidgetAction\(key, widgetAction\)\)/,
  );
  assert.deepEqual(Object.values(WIDGET_ACTIONS), ['open_roof', 'close_roof', 'secure', 'scan']);
  for (const key of Object.keys(SCENE_ACTIONS))
    assert.match(app, new RegExp(`onSceneAction\\(SCENE_ACTIONS\\.${key}`), key);
  assert.deepEqual(
    manifest.actions.map((a) => a.key),
    Object.values(ACTIONS),
  );
  for (const key of Object.keys(ACTIONS))
    assert.match(app, new RegExp(`onAction\\(ACTIONS\\.${key}`), key);
  // Every trigger field is a key of the event data; the device field reads the devices.
  for (const trigger of manifest.scene_triggers) {
    const variables = trigger.variables.map((v) => v.key);
    for (const field of trigger.fields) {
      assert.ok(variables.includes(field.key), `${trigger.key}.${field.key}`);
      assert.ok(!field.required, `${trigger.key}: empty = every one`);
      if (field.key === 'device') assert.equal(field.source, 'devices');
    }
    assert.equal(variables[0], 'device', trigger.key);
  }
  const connection = byKey(byKey(manifest.scene_triggers).get('connection_changed').fields).get(
    'state',
  );
  assert.deepEqual(values(connection), Object.values(CONNECTION));
  const kind = byKey(byKey(manifest.scene_triggers).get('shutter_error').fields).get('kind');
  assert.deepEqual(values(kind), ['roof', 'cover']);
});

test('the scene actions and the configuration mirror the code', () => {
  const actions = byKey(manifest.scene_actions);
  assert.deepEqual(
    actions.get('secure_observatory').fields.map((f) => [f.key, f.default]),
    [
      ['park_telescopes', true],
      ['close_roofs', true],
      ['close_covers', true],
    ],
  );
  assert.deepEqual(
    actions.get('secure_observatory').outputs.map((o) => o.key),
    ['commands', 'errors'],
  );
  assert.equal(actions.get('secure_observatory').timeout_seconds, 120);
  for (const key of ['park', 'unpark']) {
    assert.deepEqual(
      actions.get(key).fields.map((f) => [f.key, f.source, f.required]),
      [['device', 'devices', true]],
    );
  }
  const config = byKey(manifest.config_schema);
  assert.deepEqual(values(config.get('poll_seconds')), POLL_SECONDS.options.map(String));
  assert.equal(config.get('poll_seconds').default, String(POLL_SECONDS.default));
  assert.deepEqual(
    [config.get('discovery').type, config.get('discovery').default],
    ['boolean', true],
  );
  assert.equal(config.get('servers').type, 'string');
  assert.equal(config.get('servers').required, undefined);
  const language = config.get('language');
  assert.deepEqual(values(language), [AUTO_LANGUAGE, ...LANGUAGES]);
  assert.ok(config.get('intro').links.every((link) => link.url.startsWith('https://')));
});

test('limits of the store: counts, timeouts, sizes', () => {
  assert.ok(manifest.widgets.length >= 1 && manifest.widgets.length <= 5);
  for (const trigger of manifest.scene_triggers) {
    assert.ok((trigger.fields ?? []).length <= 10 && trigger.variables.length <= 20, trigger.key);
  }
  for (const action of [...manifest.scene_actions, ...manifest.actions]) {
    assert.ok(action.timeout_seconds >= 5 && action.timeout_seconds <= 120, action.key);
  }
  for (const widget of manifest.widgets) assert.ok(widget.action_timeout_seconds <= 120);
  const size = statSync(new URL('../gladys-assistant-integration.json', import.meta.url)).size;
  assert.ok(size < 100 * 1024, `${size} bytes`);
  const cover = readFileSync(new URL('../cover.jpg', import.meta.url));
  assert.ok(cover.length < 150 * 1024, `cover.jpg: ${cover.length} bytes`);
  assert.equal(cover.readUInt16BE(0), 0xffd8, 'cover.jpg is a JPEG');
});
