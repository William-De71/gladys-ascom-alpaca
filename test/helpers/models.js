// Device models with their capabilities, as discovery builds them (see
// test/helpers/observatory.js for the same observatory over HTTP).

const SERVER = { host: '192.168.1.30', port: 11111 };

const MODELS = {
  safety: {
    type: 'safetymonitor',
    number: 0,
    uniqueId: 'u-safety',
    name: 'Rain and cloud safety',
    server: SERVER,
    caps: {},
  },
  weather: {
    type: 'observingconditions',
    number: 0,
    uniqueId: 'u-weather',
    name: 'Boltwood weather',
    server: SERVER,
    caps: {
      conditions: [
        'temperature',
        'dewpoint',
        'humidity',
        'pressure',
        'cloudcover',
        'skyquality',
        'skytemperature',
      ],
    },
  },
  roof: {
    type: 'dome',
    number: 0,
    uniqueId: 'A1B2-C3',
    name: 'Roll-off roof',
    server: SERVER,
    caps: { canSetShutter: true, canPark: false, hasAzimuth: false },
  },
  mount: {
    type: 'telescope',
    number: 0,
    uniqueId: 'u-mount',
    name: 'EQ6-R Pro',
    server: SERVER,
    caps: { canPark: true, canUnpark: true, canSetTracking: true },
  },
  flat: {
    type: 'covercalibrator',
    number: 0,
    uniqueId: 'u-flat',
    name: 'Flip-flat',
    server: SERVER,
    caps: { hasCover: true, hasCalibrator: true, maxBrightness: 255 },
  },
  box: {
    type: 'switch',
    number: 0,
    uniqueId: 'u-box',
    name: 'Pegasus power box',
    server: SERVER,
    caps: {
      switches: [
        { id: 0, name: '12V out 1', canWrite: true, min: 0, max: 1, step: 1 },
        { id: 1, name: 'Dew heater A', canWrite: true, min: 0, max: 100, step: 5 },
        { id: 2, name: 'Input voltage', canWrite: false, min: 0, max: 15, step: 0.1 },
      ],
    },
  },
};

export { SERVER, MODELS };
