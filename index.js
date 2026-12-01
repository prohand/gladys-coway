// -----------------------------------------------------------------------------
// Entry point of the Coway integration for Gladys Assistant.
//
// The SDK reads the environment the Gladys supervisor gives the container
// (GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR):
// `new GladysIntegration()` is enough. Every handler lives in src/app.js.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { registerHandlers } from './src/app.js';

const gladys = new GladysIntegration();
const service = registerHandlers(gladys);

// SIGTERM/SIGINT: stop the refresh loop, then the SDK disconnects and exits.
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  service.stop();
});

logger.info('Starting the Coway integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
