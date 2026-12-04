// -----------------------------------------------------------------------------
// The client of the ASCOM Alpaca servers of the local network, after the
// official specifications of the ASCOM Initiative (MIT):
//   - Alpaca Management API (AlpacaManagementAPI_v1.yaml):
//       GET /management/v1/description        the server
//       GET /management/v1/configureddevices  [{ DeviceName, DeviceType,
//                                               DeviceNumber, UniqueID }]
//   - Alpaca Device API (AlpacaDeviceAPI_v1.yaml):
//       GET  /api/v1/{type}/{number}/{property}?ClientID=…&ClientTransactionID=…
//       PUT  /api/v1/{type}/{number}/{method}   form-urlencoded body
//     → { Value, ErrorNumber, ErrorMessage, ClientTransactionID,
//         ServerTransactionID }; ErrorNumber 0 = success, 0x400 = not
//     implemented, 0x407 = not connected; HTTP 400 / 500 carry a text body.
//   - discovery (ASCOM libraries): the datagram "alpacadiscovery1" broadcast
//     on UDP 32227, answered with { "AlpacaPort": n } by every server. The
//     container cannot broadcast: the core sends it (scanNetwork).
//
// URLs are lower case, parameter names case-insensitive: the answers are read
// whatever their casing.
// -----------------------------------------------------------------------------

const DISCOVERY_PORT = 32227;
const DISCOVERY_PAYLOAD = Buffer.from('alpacadiscovery1', 'ascii');
const ERRORS = {
  NOT_IMPLEMENTED: 0x400,
  INVALID_VALUE: 0x401,
  VALUE_NOT_SET: 0x402,
  NOT_CONNECTED: 0x407,
  INVALID_WHILE_PARKED: 0x408,
  INVALID_OPERATION: 0x40b,
};
const GET_TIMEOUT_MS = 5 * 1000;
const PUT_TIMEOUT_MS = 10 * 1000;

class AlpacaError extends Error {
  /**
   * @param {number} number - ASCOM error number.
   * @param {string} message - Its message.
   */
  constructor(number, message) {
    super(message || `ASCOM error 0x${number.toString(16)}`);
    this.name = 'AlpacaError';
    this.number = number;
  }

  /** @returns {boolean} The member does not exist on this device. */
  get notImplemented() {
    return this.number === ERRORS.NOT_IMPLEMENTED;
  }
}

class HttpError extends Error {
  /**
   * @param {number} status - HTTP status.
   * @param {string} message - Text of the answer.
   */
  constructor(status, message) {
    super(`HTTP ${status}${message ? `: ${message.slice(0, 120)}` : ''}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

class UnreachableError extends Error {
  /** @param {string} message - Why. */
  constructor(message) {
    super(message);
    this.name = 'UnreachableError';
  }
}

/**
 * @description The port of a discovery reply ({ "AlpacaPort": 11111 }).
 * @param {string} payloadBase64 - The raw datagram.
 * @returns {number|null} The port, or null when it is not an Alpaca reply.
 */
function parseDiscoveryReply(payloadBase64) {
  try {
    const json = JSON.parse(Buffer.from(String(payloadBase64), 'base64').toString('utf8'));
    const key = Object.keys(json ?? {}).find((name) => name.toLowerCase() === 'alpacaport');
    const port = Number(json[key]);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
  } catch {
    return null;
  }
}

/**
 * @description "192.168.1.30:11111, observatory.local:32323" → servers.
 * @param {string} text - The addresses typed by the user.
 * @returns {Array<{host: string, port: number}>} The servers (port 11111 when absent).
 */
function parseServers(text) {
  const seen = new Set();
  return String(text ?? '')
    .split(/[\s,;]+/)
    .map((item) =>
      item
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/\/.*$/, ''),
    )
    .filter(Boolean)
    .map((item) => {
      const match = /^(\[[0-9a-f:]+\]|[^:]+)(?::(\d{1,5}))?$/i.exec(item);
      if (!match) return null;
      const port = match[2] ? Number(match[2]) : 11111;
      if (!(port > 0 && port < 65536)) return null;
      return { host: match[1], port };
    })
    .filter((server) => {
      if (!server) return false;
      const key = `${server.host}:${server.port}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * @description A key of an answer, whatever its casing.
 * @param {object} object - The answer.
 * @param {string} name - The key.
 * @returns {unknown} The value.
 */
function field(object, name) {
  if (!object || typeof object !== 'object') return undefined;
  const key = Object.keys(object).find((item) => item.toLowerCase() === name.toLowerCase());
  return key === undefined ? undefined : object[key];
}

/**
 * @description Create the client.
 * @param {object} [options] - Options.
 * @param {Function} [options.fetch] - fetch (tests).
 * @param {Function} [options.random] - `() => [0, 1)` (client id).
 * @param {string} [options.userAgent] - User-Agent.
 * @returns {object} The client.
 */
function createAlpacaApi({
  fetch: fetchImpl = globalThis.fetch,
  random = Math.random,
  userAgent = 'gladys-ascom-alpaca',
} = {}) {
  // "a random value between 1 and 65535", chosen at start-up (spec).
  const clientId = 1 + Math.floor(random() * 65535);
  let transaction = 0;

  /**
   * @description One request to a server.
   * @param {{host: string, port: number}} server - The server.
   * @param {string} path - The path.
   * @param {object} [options] - Options.
   * @param {string} [options.method] - GET or PUT.
   * @param {object} [options.params] - Parameters (query or form body).
   * @returns {Promise<object>} The JSON answer.
   */
  async function request(server, path, { method = 'GET', params = {} } = {}) {
    transaction = (transaction % 4294967295) + 1;
    const all = { ...params, ClientID: clientId, ClientTransactionID: transaction };
    const form = new URLSearchParams(
      Object.entries(all).map(([key, value]) => [
        key,
        typeof value === 'boolean' ? (value ? 'True' : 'False') : String(value),
      ]),
    );
    const host =
      server.host.includes(':') && !server.host.startsWith('[') ? `[${server.host}]` : server.host;
    const url = `http://${host}:${server.port}${path}${method === 'GET' ? `?${form}` : ''}`;
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          'user-agent': userAgent,
          accept: 'application/json',
          ...(method === 'PUT' ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
        },
        body: method === 'PUT' ? form.toString() : undefined,
        signal: AbortSignal.timeout(method === 'PUT' ? PUT_TIMEOUT_MS : GET_TIMEOUT_MS),
      });
    } catch (err) {
      const reason =
        err?.name === 'TimeoutError'
          ? 'timeout'
          : (err?.cause?.code ?? err?.code ?? err?.message ?? 'network');
      throw new UnreachableError(
        `${server.host}:${server.port} unreachable (${String(reason).slice(0, 60)})`,
      );
    }
    const text = await response.text();
    if (!response.ok) throw new HttpError(response.status, text.trim());
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new HttpError(response.status, 'not JSON');
    }
    const number = Number(field(json, 'ErrorNumber') ?? 0);
    if (number !== 0)
      throw new AlpacaError(number, String(field(json, 'ErrorMessage') ?? '').slice(0, 300));
    return json;
  }

  const devicePath = (device, member) => `/api/v1/${device.type}/${device.number}/${member}`;

  return {
    clientId,
    /**
     * @param {{host: string, port: number}} server - The server.
     * @returns {Promise<Array<{name: string, type: string, number: number, uniqueId: string}>>} Its devices.
     */
    async configuredDevices(server) {
      const json = await request(server, '/management/v1/configureddevices');
      const list = field(json, 'Value');
      return (Array.isArray(list) ? list : [])
        .map((item) => ({
          name: String(field(item, 'DeviceName') ?? '').trim(),
          type: String(field(item, 'DeviceType') ?? '').toLowerCase(),
          number: Number(field(item, 'DeviceNumber')),
          uniqueId: String(field(item, 'UniqueID') ?? '').trim(),
        }))
        .filter((item) => item.type && Number.isInteger(item.number) && item.number >= 0);
    },
    /**
     * @param {{host: string, port: number}} server - The server.
     * @returns {Promise<{name: string, manufacturer: string, version: string, location: string}>} It.
     */
    async description(server) {
      const value = field(await request(server, '/management/v1/description'), 'Value') ?? {};
      return {
        name: String(field(value, 'ServerName') ?? ''),
        manufacturer: String(field(value, 'Manufacturer') ?? ''),
        version: String(field(value, 'ManufacturerVersion') ?? ''),
        location: String(field(value, 'Location') ?? ''),
      };
    },
    /**
     * @description Read a property.
     * @param {object} device - `{ server, type, number }`.
     * @param {string} property - Lower case name.
     * @param {object} [params] - Query parameters (Id of a switch).
     * @returns {Promise<unknown>} Its value.
     */
    async get(device, property, params = {}) {
      return field(await request(device.server, devicePath(device, property), { params }), 'Value');
    },
    /**
     * @description Run a method or set a property.
     * @param {object} device - `{ server, type, number }`.
     * @param {string} member - Lower case name.
     * @param {object} [params] - Body parameters.
     * @returns {Promise<void>} Done.
     */
    async put(device, member, params = {}) {
      await request(device.server, devicePath(device, member), { method: 'PUT', params });
    },
    /**
     * @description The operational state in one call (Platform 7 DeviceState).
     * @param {object} device - `{ server, type, number }`.
     * @returns {Promise<object>} Lower-case name → value.
     */
    async deviceState(device) {
      const list = field(await request(device.server, devicePath(device, 'devicestate')), 'Value');
      return Object.fromEntries(
        (Array.isArray(list) ? list : [])
          .map((item) => [String(field(item, 'Name') ?? '').toLowerCase(), field(item, 'Value')])
          .filter(([name]) => name),
      );
    },
  };
}

export {
  DISCOVERY_PORT,
  DISCOVERY_PAYLOAD,
  ERRORS,
  AlpacaError,
  HttpError,
  UnreachableError,
  parseDiscoveryReply,
  parseServers,
  createAlpacaApi,
};
