// -----------------------------------------------------------------------------
// SDK wiring: every Gladys handler of the integration, registered on the
// client given by index.js (the real one) or by the tests (the SDK's fake
// Gladys). Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig, hasCredentials } from './config.js';
import { buildDiscoveredDevices } from './devices/index.js';
import { CONNECTION_MESSAGES, connectionMessage, purifiersFoundMessage } from './messages.js';
import { SCENE_ACTIONS } from './scenes.js';
import { CowayService } from './service.js';
import { WIDGETS, WIDGET_KEYS } from './widgets.js';

const logger = createLogger({ name: 'app' });

// Keys of the manifest `actions` (Configuration screen buttons) handled here.
export const ACTION_KEYS = ['test_connection'];

/**
 * Register the handlers and return the service (its refresh loop starts on
 * the `connected` event).
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ createClient?: (options: object) => object }} [options]
 */
export function registerHandlers(gladys, options = {}) {
  const service = new CowayService(gladys, options);
  service.widgetKeys = WIDGET_KEYS;
  service.configure(normalizeConfig());

  // --- Discovery: read the account again and publish its purifiers ----------
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> reading the Coway account');
    try {
      await service.refresh();
    } catch {
      // Already reported through the connection status: publish what we know.
    }
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, service.getPurifiers()));
  });

  // --- Command: the user acts on a feature ----------------------------------
  gladys.onSetValue(async (device, feature, value) => {
    logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
    await service.setValue(device, feature, value);
  });

  // --- Configuration screen action -------------------------------------------
  gladys.onAction(ACTION_KEYS[0], async () => {
    if (!hasCredentials(service.config)) {
      return CONNECTION_MESSAGES.not_configured;
    }
    try {
      const purifiers = await service.refresh({ publishDevices: true });
      return purifiersFoundMessage(purifiers.length);
    } catch (err) {
      return connectionMessage(err);
    }
  });

  // --- Scene actions ---------------------------------------------------------
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(service, { fields }));
  }

  // --- Dashboard widgets -----------------------------------------------------
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(service, request));
    gladys.onWidgetAction(key, (actionKey, params, { settings } = {}) =>
      widget.action(service, { actionKey, params, settings }),
    );
  }

  // --- Configuration updated by the user -------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    service.configure(normalizeConfig(newConfig));
    // A new account, a new interval or a new threshold: restart the loop.
    await service.start();
  });

  // --- Connection lifecycle --------------------------------------------------
  gladys.on('connected', async () => {
    try {
      service.configure(normalizeConfig(await gladys.getConfig()));
      await service.start();
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
  });

  gladys.on('disconnected', () => {
    service.stop();
  });

  return service;
}
