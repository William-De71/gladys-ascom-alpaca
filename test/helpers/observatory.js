// -----------------------------------------------------------------------------
// A made-up observatory answering like an ASCOM Alpaca server, at the fetch
// level, after the official Alpaca specifications (AlpacaDeviceAPI_v1.yaml,
// AlpacaManagementAPI_v1.yaml): management routes, GET properties with
// ClientID / ClientTransactionID in the query, PUT methods with a
// form-urlencoded body, { Value, ErrorNumber, ErrorMessage, … } answers,
// 0x400 for a member the device does not implement, 0x407 while not
// connected, HTTP 400 for an unknown device, DeviceState on Platform 7
// devices. Never a real server.
//
// The observatory: a safety monitor, a weather station (no wind sensor),
// a roll-off roof (Dome with a shutter, no azimuth), a telescope mount,
// a cover with a flat panel, and a switch box of four outputs.
// -----------------------------------------------------------------------------

const SERVER = { host: '192.168.1.30', port: 11111 };

/**
 * @description A fresh observatory.
 * @returns {object} The devices, by "type/number".
 */
function observatory() {
  return {
    'safetymonitor/0': {
      name: 'Rain and cloud safety',
      uniqueId: 'a1b2c3d4-0000-4000-8000-000000000001',
      connected: true,
      deviceState: true,
      props: { issafe: true },
    },
    'observingconditions/0': {
      name: 'Boltwood weather',
      uniqueId: 'a1b2c3d4-0000-4000-8000-000000000002',
      connected: true,
      deviceState: true,
      props: {
        temperature: 8.4,
        dewpoint: 5.1,
        humidity: 79,
        pressure: 1013.2,
        rainrate: 0,
        cloudcover: 12,
        skyquality: 21.3,
        skytemperature: -18.5,
        skybrightness: 0.002,
      },
    },
    'dome/0': {
      name: 'Roll-off roof',
      uniqueId: 'a1b2c3d4-0000-4000-8000-000000000003',
      connected: false,
      deviceState: false,
      props: {
        cansetshutter: true,
        canpark: false,
        cansetazimuth: false,
        shutterstatus: 1,
        atpark: false,
        slewing: false,
      },
    },
    'telescope/0': {
      name: 'EQ6-R Pro',
      uniqueId: 'a1b2c3d4-0000-4000-8000-000000000004',
      connected: true,
      deviceState: true,
      props: {
        canpark: true,
        canunpark: true,
        cansettracking: true,
        atpark: false,
        tracking: true,
        slewing: false,
      },
    },
    'covercalibrator/0': {
      name: 'Flip-flat',
      uniqueId: 'a1b2c3d4-0000-4000-8000-000000000005',
      connected: true,
      deviceState: true,
      props: { coverstate: 1, calibratorstate: 1, brightness: 0, maxbrightness: 255 },
    },
    'switch/0': {
      name: 'Pegasus power box',
      uniqueId: 'a1b2c3d4-0000-4000-8000-000000000006',
      connected: true,
      deviceState: false,
      switches: [
        { name: '12V out 1', canwrite: true, min: 0, max: 1, step: 1, value: 1 },
        { name: 'Mount power', canwrite: true, min: 0, max: 1, step: 1, value: 0 },
        { name: 'Dew heater A', canwrite: true, min: 0, max: 100, step: 1, value: 40 },
        { name: 'Input voltage', canwrite: false, min: 0, max: 15, step: 0.1, value: 12.6 },
      ],
    },
  };
}

const answer = (value, extra = {}) =>
  new Response(
    JSON.stringify({
      Value: value,
      ErrorNumber: 0,
      ErrorMessage: '',
      ClientTransactionID: 1,
      ServerTransactionID: 1,
      ...extra,
    }),
    { status: 200 },
  );
const ascomError = (number, message) =>
  new Response(
    JSON.stringify({
      ErrorNumber: number,
      ErrorMessage: message,
      ClientTransactionID: 1,
      ServerTransactionID: 1,
    }),
    { status: 200 },
  );
/**
 * @description A moving roof or mount ends its move after it was read once.
 * @param {object} device - The device.
 */
function settle(device) {
  const props = device.props ?? {};
  if (device.pending === 'park') {
    props.atpark = true;
    props.slewing = false;
    props.tracking = false;
  } else if (device.pending !== undefined) {
    props.shutterstatus = device.pending;
  }
  delete device.pending;
}

const lower = (params) =>
  Object.fromEntries([...params.entries()].map(([key, value]) => [key.toLowerCase(), value]));

/**
 * @description The fake server, as a fetch.
 * @param {object} [options] - Options.
 * @param {object} [options.devices] - The observatory (default: a fresh one).
 * @param {object} [options.server] - Its address.
 * @returns {Function} fetch, with `.devices`, `.calls`, `.down` and `.puts`.
 */
function fakeObservatory({ devices = observatory(), server = SERVER } = {}) {
  const calls = [];
  const puts = [];
  const fetch = async (url, init = {}) => {
    const target = new URL(url);
    const method = init.method ?? 'GET';
    if (fetch.down || target.hostname !== server.host || Number(target.port) !== server.port) {
      throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
    }
    const params = lower(
      method === 'GET' ? target.searchParams : new URLSearchParams(init.body ?? ''),
    );
    calls.push(`${method} ${target.pathname}${params.id !== undefined ? `?Id=${params.id}` : ''}`);
    if (!params.clientid || !params.clienttransactionid)
      return new Response('ClientID missing', { status: 400 });
    if (target.pathname === '/management/v1/configureddevices') {
      return answer(
        Object.entries(devices).map(([key, device]) => ({
          DeviceName: device.name,
          DeviceType: key.split('/')[0].replace(/^./, (c) => c.toUpperCase()),
          DeviceNumber: Number(key.split('/')[1]),
          UniqueID: device.uniqueId,
        })),
      );
    }
    if (target.pathname === '/management/v1/description') {
      return answer({
        ServerName: 'Observatory server',
        Manufacturer: 'Made up',
        ManufacturerVersion: '1.0',
        Location: 'Garden',
      });
    }
    const match = /^\/api\/v1\/([a-z]+)\/(\d+)\/([a-z]+)$/.exec(target.pathname);
    const device = match ? devices[`${match[1]}/${match[2]}`] : null;
    if (!device) return new Response(`Unknown device ${target.pathname}`, { status: 400 });
    const member = match[3];
    const props = device.props ?? {};
    if (method === 'PUT') puts.push({ device: `${match[1]}/${match[2]}`, member, params });

    if (member === 'connected') {
      if (method === 'PUT') {
        device.connected = params.connected === 'True';
        return answer(null);
      }
      return answer(device.connected);
    }
    if (member === 'interfaceversion') return answer(device.deviceState ? 4 : 2);
    if (member === 'driverinfo') return answer(`${device.name} driver`);
    if (!device.connected) return ascomError(0x407, 'Not connected');
    if (member === 'devicestate') {
      if (!device.deviceState) return ascomError(0x400, 'DeviceState is not implemented');
      const response = answer([
        ...Object.entries(props).map(([name, value]) => ({ Name: name, Value: value })),
        { Name: 'TimeStamp', Value: '2026-12-04T21:00:00' },
      ]);
      settle(device);
      return response;
    }

    if (method === 'PUT') {
      switch (member) {
        case 'openshutter':
          props.shutterstatus = 2;
          device.pending = 0;
          return answer(null);
        case 'closeshutter':
          props.shutterstatus = 3;
          device.pending = 1;
          return answer(null);
        case 'abortslew':
          return answer(null);
        case 'park':
          if (!props.canpark) return ascomError(0x400, 'Park is not implemented');
          props.slewing = true;
          device.pending = 'park';
          return answer(null);
        case 'unpark':
          props.atpark = false;
          return answer(null);
        case 'tracking':
          props.tracking = params.tracking === 'True';
          return answer(null);
        case 'opencover':
          props.coverstate = 3;
          return answer(null);
        case 'closecover':
          props.coverstate = 1;
          return answer(null);
        case 'haltcover':
          return answer(null);
        case 'calibratoron':
          props.calibratorstate = 3;
          props.brightness = Number(params.brightness);
          return answer(null);
        case 'calibratoroff':
          props.calibratorstate = 1;
          props.brightness = 0;
          return answer(null);
        case 'setswitch':
          device.switches[Number(params.id)].value = params.state === 'True' ? 1 : 0;
          return answer(null);
        case 'setswitchvalue':
          if (!device.switches[Number(params.id)].canwrite)
            return ascomError(0x40b, 'Read-only switch');
          device.switches[Number(params.id)].value = Number(params.value);
          return answer(null);
        default:
          return ascomError(0x400, `${member} is not implemented`);
      }
    }

    if (device.switches) {
      const item = device.switches[Number(params.id)];
      if (member === 'maxswitch') return answer(device.switches.length);
      if (!item) return ascomError(0x401, 'Invalid Id');
      const map = {
        getswitchname: item.name,
        canwrite: item.canwrite,
        minswitchvalue: item.min,
        maxswitchvalue: item.max,
        switchstep: item.step,
        getswitchvalue: item.value,
        getswitch: item.value > item.min,
      };
      return member in map
        ? answer(map[member])
        : ascomError(0x400, `${member} is not implemented`);
    }
    if (member in props) {
      const value = props[member];
      // The state of a move is read: it ends at the next reading.
      if (['shutterstatus', 'atpark'].includes(member)) settle(device);
      return answer(value);
    }
    return ascomError(0x400, `${member} is not implemented`);
  };
  fetch.devices = devices;
  fetch.calls = calls;
  fetch.puts = puts;
  fetch.down = false;
  return fetch;
}

export { SERVER, observatory, fakeObservatory };
