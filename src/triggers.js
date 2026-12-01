// -----------------------------------------------------------------------------
// Scene triggers (manifest `scene_triggers`).
//
// Each refresh compares the new reading of every purifier with the previous
// one and fires ONE event per transition (never one per poll):
//   - air_quality_changed      the indoor air quality grade changed;
//   - filter_replacement_due   a filter fell to the alert threshold;
//   - purifier_connection_changed  a purifier went offline or came back.
//
// The first reading after a start only sets the reference: restarting the
// integration must not replay events that already happened.
//
// The event `data` is flat: `device` (the device external_id, matched by the
// scene's "device" filter), then the filter fields and the scene variables.
// -----------------------------------------------------------------------------

import { deviceExternalId } from './devices/index.js';

export const TRIGGERS = {
  AIR_QUALITY_CHANGED: 'air_quality_changed',
  FILTER_REPLACEMENT_DUE: 'filter_replacement_due',
  CONNECTION_CHANGED: 'purifier_connection_changed',
};

export const TRIGGER_KEYS = Object.values(TRIGGERS);

// Filter names as the trigger `filter` field declares them.
export const FILTER_KEYS = { pre: 'pre_filter', max2: 'max2_filter', odor: 'odor_filter' };

/**
 * Scene events between two readings of the same purifier (`previous` is
 * undefined for a purifier seen for the first time).
 */
export function detectEvents(gladys, previous, current, config) {
  if (!previous) {
    return [];
  }
  const base = { device: deviceExternalId(gladys, current), device_name: current.name };
  const events = [];

  if (previous.online !== null && current.online !== null && previous.online !== current.online) {
    events.push({
      key: TRIGGERS.CONNECTION_CHANGED,
      data: { ...base, status: current.online ? 'online' : 'offline' },
    });
  }

  // An offline purifier reports nothing new: no air or filter event from it.
  if (current.online === false) {
    return events;
  }

  if (previous.grade && current.grade && previous.grade !== current.grade) {
    events.push({
      key: TRIGGERS.AIR_QUALITY_CHANGED,
      data: {
        ...base,
        grade: current.grade,
        previous_grade: previous.grade,
        pm25: current.pm25,
        pm10: current.pm10,
      },
    });
  }

  const threshold = config.filter_alert_threshold;
  for (const [filter, name] of Object.entries(FILTER_KEYS)) {
    const before = previous.filters?.[filter];
    const now = current.filters?.[filter];
    if (before === undefined || now === undefined) {
      continue;
    }
    if (before > threshold && now <= threshold) {
      events.push({
        key: TRIGGERS.FILTER_REPLACEMENT_DUE,
        data: { ...base, filter: name, remaining: now },
      });
    }
  }
  return events;
}
