// The Alpaca client: URLs, parameters, answers in any casing, errors,
// discovery replies, addresses typed by the user.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAlpacaApi,
  parseDiscoveryReply,
  parseServers,
  AlpacaError,
  HttpError,
  UnreachableError,
  DISCOVERY_PAYLOAD,
} from '../src/alpaca-api.js';

const SERVER = { host: '192.168.1.30', port: 11111 };
const DEVICE = { server: SERVER, type: 'switch', number: 0 };

function recorder(answer) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body, headers: init.headers });
    return answer(url, init);
  };
  fetch.calls = calls;
  return fetch;
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('GET: lower-case URL, ClientID and ClientTransactionID in the query, Value in any casing', async () => {
  const fetch = recorder(() => json({ value: 3, errornumber: 0, errormessage: '' }));
  const api = createAlpacaApi({ fetch, random: () => 0.5, userAgent: 'gladys-ascom-alpaca/0.1.0' });
  assert.equal(api.clientId, 32768);
  assert.equal(await api.get(DEVICE, 'getswitchvalue', { Id: 2 }), 3);
  await api.get(DEVICE, 'maxswitch');
  const [first, second] = fetch.calls;
  const url = new URL(first.url);
  assert.equal(
    url.origin + url.pathname,
    'http://192.168.1.30:11111/api/v1/switch/0/getswitchvalue',
  );
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    Id: '2',
    ClientID: '32768',
    ClientTransactionID: '1',
  });
  assert.equal(
    new URL(second.url).searchParams.get('ClientTransactionID'),
    '2',
    'one transaction id per request',
  );
  assert.equal(first.headers['user-agent'], 'gladys-ascom-alpaca/0.1.0');
});

test('PUT: a form-urlencoded body, booleans as True / False', async () => {
  const fetch = recorder(() => json({ Value: null, ErrorNumber: 0, ErrorMessage: '' }));
  const api = createAlpacaApi({ fetch, random: () => 0 });
  await api.put(DEVICE, 'setswitch', { Id: 1, State: true });
  const [call] = fetch.calls;
  assert.equal(call.method, 'PUT');
  assert.equal(call.url, 'http://192.168.1.30:11111/api/v1/switch/0/setswitch');
  assert.equal(call.headers['content-type'], 'application/x-www-form-urlencoded');
  assert.equal(call.body, 'Id=1&State=True&ClientID=1&ClientTransactionID=1');
});

test('management: configured devices and description; DeviceState as a map', async () => {
  const fetch = recorder((url) => {
    if (url.includes('configureddevices')) {
      return json({
        Value: [
          { DeviceName: 'Roof', DeviceType: 'Dome', DeviceNumber: 0, UniqueID: 'u-1' },
          { devicename: 'Bad', devicetype: '', devicenumber: 1 },
          { DeviceName: 'Cam', DeviceType: 'Camera', DeviceNumber: -1, UniqueID: 'u-2' },
        ],
        ErrorNumber: 0,
      });
    }
    if (url.includes('description'))
      return json({
        Value: {
          ServerName: 'Obs',
          Manufacturer: 'Me',
          ManufacturerVersion: '2',
          Location: 'Garden',
        },
      });
    return json({
      Value: [
        { Name: 'ShutterStatus', Value: 1 },
        { Name: 'TimeStamp', Value: 'x' },
      ],
      ErrorNumber: 0,
    });
  });
  const api = createAlpacaApi({ fetch });
  assert.deepEqual(await api.configuredDevices(SERVER), [
    { name: 'Roof', type: 'dome', number: 0, uniqueId: 'u-1' },
  ]);
  assert.deepEqual(await api.description(SERVER), {
    name: 'Obs',
    manufacturer: 'Me',
    version: '2',
    location: 'Garden',
  });
  assert.deepEqual(await api.deviceState({ server: SERVER, type: 'dome', number: 0 }), {
    shutterstatus: 1,
    timestamp: 'x',
  });
  assert.match(
    fetch.calls[0].url,
    /^http:\/\/192\.168\.1\.30:11111\/management\/v1\/configureddevices\?ClientID=/,
  );
});

test('errors: ASCOM error numbers, HTTP 400 with a text body, unreachable, not JSON', async () => {
  let next;
  const api = createAlpacaApi({ fetch: async () => next() });
  next = () =>
    json({ Value: null, ErrorNumber: 0x400, ErrorMessage: 'Azimuth is not implemented' });
  await assert.rejects(
    api.get(DEVICE, 'azimuth'),
    (err) =>
      err instanceof AlpacaError &&
      err.notImplemented &&
      err.message === 'Azimuth is not implemented',
  );
  next = () => json({ ErrorNumber: 0x407, ErrorMessage: '' });
  await assert.rejects(
    api.get(DEVICE, 'x'),
    (err) => err instanceof AlpacaError && err.number === 0x407 && /0x407/.test(err.message),
  );
  next = () => new Response('Device switch/9 does not exist', { status: 400 });
  await assert.rejects(
    api.get(DEVICE, 'x'),
    (err) => err instanceof HttpError && err.status === 400 && /does not exist/.test(err.message),
  );
  next = () => {
    throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'EHOSTUNREACH' } });
  };
  await assert.rejects(
    api.get(DEVICE, 'x'),
    (err) =>
      err instanceof UnreachableError &&
      err.message === '192.168.1.30:11111 unreachable (EHOSTUNREACH)',
  );
  next = () => new Response('<html>', { status: 200 });
  await assert.rejects(api.get(DEVICE, 'x'), /not JSON/);
});

test('an IPv6 server is put in brackets', async () => {
  const fetch = recorder(() => json({ Value: true, ErrorNumber: 0 }));
  const api = createAlpacaApi({ fetch });
  await api.get(
    { server: { host: 'fd00::30', port: 11111 }, type: 'safetymonitor', number: 0 },
    'issafe',
  );
  assert.match(
    fetch.calls[0].url,
    /^http:\/\/\[fd00::30\]:11111\/api\/v1\/safetymonitor\/0\/issafe\?/,
  );
});

test('discovery: the datagram, the replies', () => {
  assert.equal(DISCOVERY_PAYLOAD.toString('ascii'), 'alpacadiscovery1');
  const reply = (text) => Buffer.from(text).toString('base64');
  assert.equal(parseDiscoveryReply(reply('{"AlpacaPort": 11111}')), 11111);
  assert.equal(parseDiscoveryReply(reply('{"alpacaport":32323}')), 32323);
  assert.equal(parseDiscoveryReply(reply('{"AlpacaPort": 0}')), null);
  assert.equal(parseDiscoveryReply(reply('{"Other": 1}')), null);
  assert.equal(parseDiscoveryReply(reply('not json')), null);
});

test('the servers typed by the user', () => {
  assert.deepEqual(
    parseServers(
      '192.168.1.30:11111, roof.local:32323 ; http://10.0.0.5/ 10.0.0.5:11111 [fd00::1]:4000 bad:99999',
    ),
    [
      { host: '192.168.1.30', port: 11111 },
      { host: 'roof.local', port: 32323 },
      { host: '10.0.0.5', port: 11111 },
      { host: '[fd00::1]', port: 4000 },
    ],
  );
  assert.deepEqual(parseServers(''), []);
  assert.deepEqual(parseServers(undefined), []);
});
