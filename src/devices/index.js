// -----------------------------------------------------------------------------
// Device registry.
//
// The devices of this integration are not a fixed list: they are the
// purifiers of the Coway account, read from the cloud. This module turns the
// normalized purifiers (src/coway/parse.js) into the payloads of the SDK —
// discovery, states, transport badges — and routes a Gladys command back to
// its purifier and feature.
// -----------------------------------------------------------------------------

import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { buildDevice, buildStates, deviceExternalId } from './purifier.js';

export { commandFor, deviceExternalId, featureExternalId, FEATURE } from './purifier.js';

/**
 * Discovery payload of every purifier.
 */
export function buildDiscoveredDevices(gladys, purifiers) {
  return purifiers.map((purifier) => buildDevice(gladys, purifier));
}

/**
 * States of every purifier, in the publishStates format.
 */
export function buildAllStates(gladys, purifiers) {
  return purifiers.flatMap((purifier) => buildStates(gladys, purifier));
}

/**
 * Transport badge of every purifier: always reached through the Coway cloud,
 * `unreachable` when the purifier is offline (Wi-Fi lost, unplugged) or its
 * status could not be read.
 */
export function buildTransportEntries(gladys, purifiers) {
  return purifiers.map((purifier) => ({
    external_id: deviceExternalId(gladys, purifier),
    transport: purifier.online === false ? DEVICE_TRANSPORTS.UNREACHABLE : DEVICE_TRANSPORTS.CLOUD,
  }));
}

/**
 * Feature key of a feature external_id of a device (`<device>:<key>`).
 */
export function featureKeyOf(deviceExternalIdValue, featureExternalIdValue) {
  const prefix = `${deviceExternalIdValue}:`;
  if (!featureExternalIdValue.startsWith(prefix)) {
    return undefined;
  }
  return featureExternalIdValue.slice(prefix.length);
}
