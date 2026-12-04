// -----------------------------------------------------------------------------
// What the integration remembers across restarts, in /data/state.json (mode
// 0600, the only writable place of the container):
//   - `servers`:   the Alpaca servers found by discovery ("host:port" →
//                  { host, port, name, seenAt }), so a restart reaches them
//                  before the next scan;
//   - `devices`:   per device key, where it is and what it can do
//                  ({ uniqueId, name, type, number, server, caps }), read once
//                  at discovery (probing a switch box takes a few requests);
//   - `snapshots`: per device key, the values the scene triggers compare
//                  (reachable, shutter, cover), so a restart never fires twice.
// A missing or unreadable file is an empty state.
// -----------------------------------------------------------------------------

import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DEFAULT_PATH = '/data/state.json';
const BUCKETS = ['servers', 'devices', 'snapshots'];

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * @description Create the store.
 * @param {object} [options] - Options.
 * @param {string|null} [options.path] - The file (null: memory only, tests).
 * @param {object} [options.logger] - Logger.
 * @returns {object} The store.
 */
function createState({ path = DEFAULT_PATH, logger = null } = {}) {
  let data = Object.fromEntries(BUCKETS.map((bucket) => [bucket, {}]));
  let dirty = false;

  if (path) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      data = Object.fromEntries(
        BUCKETS.map((bucket) => [bucket, isObject(parsed?.[bucket]) ? parsed[bucket] : {}]),
      );
    } catch (err) {
      if (err.code !== 'ENOENT') logger?.warn(`Unreadable ${path}, starting afresh`);
    }
  }

  const set = (bucket, id, value) => {
    if (JSON.stringify(data[bucket][id]) === JSON.stringify(value)) return;
    data[bucket][id] = value;
    dirty = true;
  };

  return {
    /** @returns {object[]} The servers found by discovery. */
    servers: () => Object.values(data.servers),
    /** @param {object} server - `{ host, port, name, seenAt }`. */
    setServer: (server) => set('servers', `${server.host}:${server.port}`, server),
    /** @returns {object[]} The devices known, with their capabilities. */
    devices: () => Object.entries(data.devices).map(([key, device]) => ({ key, ...device })),
    /** @param {string} key - A device. @returns {object|null} It. */
    device: (key) => (data.devices[key] ? { key, ...data.devices[key] } : null),
    /**
     * @param {string} key - The device key.
     * @param {object} device - `{ uniqueId, name, type, number, server, caps }`.
     */
    setDevice: (key, device) => set('devices', key, device),
    /** @param {string} key - A device. @returns {object|null} Its snapshot. */
    snapshot: (key) => data.snapshots[key] ?? null,
    /** @param {string} key - A device. @param {object} snapshot - Its snapshot. */
    setSnapshot: (key, snapshot) => set('snapshots', key, snapshot),
    /** @description Write the file when something changed (atomically). */
    save() {
      if (!dirty || !path) return;
      try {
        mkdirSync(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        writeFileSync(temporary, JSON.stringify(data), { mode: 0o600 });
        renameSync(temporary, path);
        dirty = false;
      } catch (err) {
        logger?.warn(`Unable to write ${path}: ${err.message}`);
      }
    },
  };
}

export { DEFAULT_PATH, createState };
