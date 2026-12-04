// -----------------------------------------------------------------------------
// Entry point of the ASCOM Alpaca external integration.
//
// The observatory of an amateur astronomer, through the ASCOM Alpaca standard
// (HTTP on the local network, discovery on UDP 32227 through Gladys):
//   - devices: safety monitors, weather stations (ObservingConditions), roofs
//     and domes, telescope mounts, covers and flat panels, switch boxes
//     (see src/device.js);
//   - scene actions: secure the observatory, park, unpark;
//   - scene triggers: a roof or cover in error, a device lost or back;
//   - dashboard widgets: the observatory, the Alpaca devices.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
//   TZ (the timezone of Gladys: the first guess of the language)
// The SDK reads the first three: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';
import { createAlpacaApi } from './src/alpaca-api.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const gladys = new GladysIntegration();
createApp(gladys, { api: createAlpacaApi({ userAgent: `gladys-ascom-alpaca/${version}` }) });

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the ASCOM Alpaca integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
