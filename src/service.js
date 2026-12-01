// -----------------------------------------------------------------------------
// Coway service: the glue between the Coway cloud client and Gladys.
//
// It owns the client (one per account), the last reading of every purifier,
// and the refresh timer. A refresh reads the whole account in one go, then:
//   - publishes the discovered devices when a purifier appeared;
//   - publishes the states that changed (publishChangedStates);
//   - publishes the transport badges (cloud / unreachable);
//   - fires the scene triggers of the transitions (src/triggers.js);
//   - reports the connection status shown in the Configuration screen;
//   - nudges the dashboard widget.
//
// The refresh runs on the integration's own timer at the user's interval:
// Gladys' poll scheduler would call it once per device, when the cloud
// answers for the whole account at once.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { CowayClient } from './coway/client.js';
import { hasCredentials } from './config.js';
import {
  buildAllStates,
  buildDiscoveredDevices,
  buildTransportEntries,
  commandFor,
  deviceExternalId,
  featureKeyOf,
} from './devices/index.js';
import { CONNECTION_MESSAGES, connectionMessage } from './messages.js';
import { detectEvents } from './triggers.js';

const logger = createLogger({ name: 'coway' });

// Re-send an unchanged value every 30 minutes, so a stable reading stays
// recently dated in Gladys.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

// After a failed refresh, wait at least this long before the next attempt:
// Coway blocks the accounts that insist.
const RETRY_DELAY_MS = 5 * 60 * 1000;
const RATE_LIMITED_DELAY_MS = 60 * 60 * 1000;

export class CowayService {
  /**
   * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
   * @param {object} [options]
   * @param {(options: object) => CowayClient} [options.createClient] (tests)
   */
  constructor(gladys, { createClient = (options) => new CowayClient(options) } = {}) {
    this.gladys = gladys;
    this.createClient = createClient;
    this.config = null;
    this.client = null;
    this.purifiers = new Map();
    this.publishedSerials = new Set();
    this.timer = null;
    this.running = false;
    this.refreshTask = null;
    this.lastError = null;
    this.lastRefreshAt = null;
    this.widgetKeys = [];
  }

  /**
   * Apply a (new) configuration. A changed account drops the client and the
   * readings of the previous one.
   */
  configure(config) {
    const previous = this.config;
    this.config = config;
    const accountChanged =
      !previous ||
      previous.username !== config.username ||
      previous.password !== config.password ||
      previous.skip_password_change !== config.skip_password_change;
    if (accountChanged) {
      this.client = hasCredentials(config)
        ? this.createClient({
            username: config.username,
            password: config.password,
            skipPasswordChange: config.skip_password_change,
          })
        : null;
      this.purifiers = new Map();
      this.publishedSerials = new Set();
    }
    return accountChanged;
  }

  getPurifiers() {
    return [...this.purifiers.values()];
  }

  findPurifier(externalId) {
    return this.getPurifiers().find(
      (purifier) => deviceExternalId(this.gladys, purifier) === externalId,
    );
  }

  /**
   * Read every purifier from the Coway cloud and publish the result. Calls
   * made while a refresh runs share it.
   */
  refresh(options = {}) {
    if (!this.refreshTask) {
      this.refreshTask = this.doRefresh(options).finally(() => {
        this.refreshTask = null;
      });
    }
    return this.refreshTask;
  }

  async doRefresh({ publishDevices = false } = {}) {
    if (!this.client) {
      this.lastError = null;
      await this.gladys.setConnectionStatus(false, CONNECTION_MESSAGES.not_configured);
      return [];
    }
    let purifiers;
    try {
      purifiers = await this.client.getPurifiers();
    } catch (err) {
      this.lastError = err;
      logger.error(`Coway refresh failed: ${err.message}`);
      await this.gladys.setConnectionStatus(false, connectionMessage(err));
      throw err;
    }
    this.lastError = null;
    this.lastRefreshAt = new Date();

    const previous = this.purifiers;
    this.purifiers = new Map(purifiers.map((purifier) => [purifier.serial, purifier]));
    for (const purifier of purifiers) {
      if (purifier.error) {
        logger.warn(`Purifier ${purifier.serial} could not be read: ${purifier.error.message}`);
      }
    }

    const newcomer = purifiers.some((purifier) => !this.publishedSerials.has(purifier.serial));
    if (publishDevices || newcomer || previous.size !== this.purifiers.size) {
      await this.gladys.publishDiscoveredDevices(buildDiscoveredDevices(this.gladys, purifiers));
      this.publishedSerials = new Set(purifiers.map((purifier) => purifier.serial));
    }
    const states = buildAllStates(this.gladys, purifiers);
    if (states.length > 0) {
      await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
    if (purifiers.length > 0) {
      await this.gladys.publishTransports(buildTransportEntries(this.gladys, purifiers));
    }
    await this.fireEvents(previous, purifiers);
    await this.gladys.setConnectionStatus(true);
    this.refreshWidgets();
    return purifiers;
  }

  async fireEvents(previous, purifiers) {
    for (const purifier of purifiers) {
      for (const event of detectEvents(
        this.gladys,
        previous.get(purifier.serial),
        purifier,
        this.config,
      )) {
        try {
          await this.gladys.publishSceneEvent(event.key, event.data);
        } catch (err) {
          // A refused event must not stop the others nor the refresh.
          logger.error(`Scene event ${event.key} refused: ${err.message}`);
        }
      }
    }
  }

  refreshWidgets() {
    for (const key of this.widgetKeys) {
      this.gladys.requestWidgetRefresh(key);
    }
  }

  /**
   * Run a Gladys command (`onSetValue`) on a purifier.
   */
  async setValue(device, feature, value) {
    let purifier = this.findPurifier(device.external_id);
    if (!purifier && this.client) {
      // A command right after a restart, before the first refresh.
      await this.refresh();
      purifier = this.findPurifier(device.external_id);
    }
    if (!purifier) {
      throw new Error(`Unknown Coway purifier ${device.external_id}`);
    }
    const featureKey = featureKeyOf(device.external_id, feature.external_id);
    return this.command(purifier, featureKey, value);
  }

  /**
   * Send a command to a purifier, then publish the new value right away:
   * the cloud status only catches up after a few seconds.
   */
  async command(purifier, featureKey, value) {
    const { code, value: rawValue, patch } = commandFor(purifier, featureKey, value);
    logger.info(`Command ${featureKey} = ${value} -> purifier ${purifier.serial}`);
    await this.client.control(purifier, code, rawValue);
    const updated = { ...purifier, ...patch };
    this.purifiers.set(purifier.serial, updated);
    const states = buildAllStates(this.gladys, [updated]);
    if (states.length > 0) {
      await this.gladys.publishChangedStates(states);
    }
    this.refreshWidgets();
    return updated;
  }

  /**
   * Refresh now, then every `poll_frequency` seconds (later after a
   * failure, see RETRY_DELAY_MS).
   */
  async start() {
    this.stop();
    this.running = true;
    await this.tick({ publishDevices: true });
  }

  async tick(options) {
    let delay = this.config.poll_frequency * 1000;
    try {
      await this.refresh(options);
    } catch (err) {
      // Wrong credentials will not fix themselves: wait for a new config.
      if (err.kind === 'auth' || err.kind === 'password_expired') {
        return;
      }
      // Back off: a blocked account must stay quiet for an hour, any other
      // failure waits at least RETRY_DELAY_MS.
      delay = err.kind === 'rate_limited' ? RATE_LIMITED_DELAY_MS : Math.max(delay, RETRY_DELAY_MS);
    }
    if (this.running) {
      this.timer = setTimeout(() => {
        this.tick().catch((err) => logger.error('Refresh loop failed', err));
      }, delay);
      this.timer.unref?.();
    }
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
