// Widget contents for the generated illustrations, built by the real code of
// the integration: the app itself (src/app.js) and the real Alpaca client,
// wired to the fake Gladys of the SDK and the made-up observatory of the
// tests (test/helpers/observatory.js), on a made-up clear night, Friday
// 4 December 2026 at 22:00 in Paris: the roof open, the mount tracking, a
// dew heater on. Never real data.
// Written as JSON for render.js: node gen.mjs <repo> <out.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createApp } = await load('src/app.js');
const { createAlpacaApi } = await load('src/alpaca-api.js');
const { LANGUAGES } = await load('src/i18n.js');
const { fakeObservatory, SERVER } = await load('test/helpers/observatory.js');
const { createFakeGladys } = await import(
  pathToFileURL(join(repo, 'node_modules/@gladysassistant/integration-sdk/lib/testing.js')).href
);

const manifest = JSON.parse(readFileSync(join(repo, 'gladys-assistant-integration.json'), 'utf8'));
const WIDGET_KEYS = ['observatory', 'devices'];
const T0 = Date.parse('2026-12-04T21:00:00Z');
const REPLY = {
  source_ip: SERVER.host,
  source_port: 32227,
  payload_base64: Buffer.from('{"AlpacaPort": 11111}').toString('base64'),
};

/**
 * @description One language: the two widgets.
 * @param {string} language - Language.
 * @returns {Promise<object>} The widget contents.
 */
async function contents(language) {
  const fetch = fakeObservatory();
  const roof = fetch.devices['dome/0'];
  roof.props.shutterstatus = 0;
  const weather = fetch.devices['observingconditions/0'];
  Object.assign(weather.props, {
    windspeed: 2.5,
    temperature: 4.6,
    dewpoint: 0.9,
    humidity: 77,
    cloudcover: 8,
    skyquality: 21.4,
  });
  const clock = { now: T0 };
  const gladys = createFakeGladys({
    config: { allow_control: true, language },
    scanResults: { 'udp-active-broadcast': [REPLY] },
  });
  const app = createApp(gladys, {
    api: createAlpacaApi({ fetch }),
    now: () => clock.now,
    statePath: null,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  await app.idle();
  const result = {};
  for (const key of WIDGET_KEYS) {
    result[key] = (await gladys.fake.widgetGet(key, { language, settings: {} })).data.content;
  }
  await gladys.fake.shutdown();
  return result;
}

const all = {};
for (const language of LANGUAGES) {
  all[language] = await contents(language);
}

const card = (key) => {
  const widget = manifest.widgets.find((item) => item.key === key);
  return { icon: widget.icon, label: widget.label };
};
writeFileSync(
  out,
  JSON.stringify({
    contents: all,
    images: {},
    cards: Object.fromEntries(WIDGET_KEYS.map((key) => [key, card(key)])),
  }),
);
