// -----------------------------------------------------------------------------
// Device type: COWAY AIR PURIFIER
//
// One Gladys device per purifier of the Coway account, keyed by the purifier
// serial number (`gladys.externalIds('purifier', serial)`): it never changes,
// unlike the name the user gives it in the IoCare+ app.
//
// Every feature below mirrors an entity of the Home Assistant integration:
// power, mode (auto, night, eco, rapid), fan speed, light, button lock, off
// timer, smart mode sensitivity, the air quality sensors (PM2.5, PM10, CO2,
// VOC, indoor air quality index) and the remaining life of the filters. A
// feature is published only when the purifier reports the value: an AIRMEGA
// without a CO2 sensor gets no CO2 feature.
//
// The FEATURE keys are forever: Gladys keys the history, the scenes and the
// dashboards on them.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import {
  COMMAND_CODES,
  MODE_VALUES,
  SENSITIVITY_VALUES,
  TIMER_MINUTES,
} from '../coway/constants.js';
import { hasMultiModeLight, supportedModes } from '../coway/parse.js';

export const DEVICE_TYPE = 'purifier';

export const FEATURE = {
  POWER: 'power',
  MODE: 'mode',
  FAN_SPEED: 'fan-speed',
  LIGHT: 'light',
  BUTTON_LOCK: 'button-lock',
  TIMER: 'timer',
  TIMER_REMAINING: 'timer-remaining',
  SMART_SENSITIVITY: 'smart-sensitivity',
  PM25: 'pm25',
  PM10: 'pm10',
  CO2: 'co2',
  VOC: 'voc',
  AQI: 'aqi',
  PRE_FILTER: 'pre-filter',
  MAX2_FILTER: 'max2-filter',
  ODOR_FILTER: 'odor-filter',
};

const MODE_LABELS = { manual: 'Manual', auto: 'Auto', night: 'Night', eco: 'Eco', rapid: 'Rapid' };
const SENSITIVITY_LABELS = { 1: 'Sensitive', 2: 'Moderate', 3: 'Insensitive' };

const timerLabel = (minutes) => (minutes === 0 ? 'Off' : `${minutes / 60} h`);

// The timer select shows the shortest duration still covering what remains.
function timerOption(remaining) {
  if (!remaining || remaining <= 0) {
    return 0;
  }
  return TIMER_MINUTES.find((minutes) => minutes >= remaining) ?? TIMER_MINUTES.at(-1);
}

function lightIsOn(purifier) {
  if (hasMultiModeLight(purifier.model)) {
    // 0 = on, 1 = on without the air quality ring, 2 = off, 3 = half off.
    return purifier.light !== 2;
  }
  return purifier.light === 2;
}

function lightValue(purifier, on) {
  if (hasMultiModeLight(purifier.model)) {
    return on ? 0 : 2;
  }
  return on ? 2 : 0;
}

const binary = (value) => (value === null || value === undefined ? null : value ? 1 : 0);

const sensor = (category, type, unit, max) => ({
  category,
  type,
  unit,
  min: 0,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

const filterLife = (category, type) => ({
  ...sensor(category, type, DEVICE_FEATURE_UNITS.PERCENT, 100),
});

const select = (options) => ({
  category: DEVICE_FEATURE_CATEGORIES.TEXT,
  type: DEVICE_FEATURE_TYPES.TEXT.SELECT,
  min: 0,
  max: 0,
  read_only: false,
  has_feedback: true,
  keep_history: false,
  supported_options: options.map(([value, label], index) => ({
    value: String(value),
    label,
    sort_order: index,
  })),
});

/**
 * Feature definitions: `available(purifier)` tells whether the purifier
 * reports it, `build(purifier)` its static description, `state(purifier)`
 * the value to publish (a number, `{ text }`, or null when unknown), and
 * `command(purifier, value)` the Coway attribute to send, with the purifier
 * fields it changes.
 */
export const FEATURES = [
  {
    key: FEATURE.POWER,
    name: 'Power',
    available: (p) => p.power !== null,
    build: () => ({
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    }),
    state: (p) => binary(p.power),
    command: (_p, value) => {
      const on = Number(value) === 1;
      return { code: COMMAND_CODES.POWER, value: on ? 1 : 0, patch: { power: on } };
    },
  },
  {
    key: FEATURE.MODE,
    name: 'Mode',
    available: (p) => p.mode !== null,
    build: (p) =>
      select(
        ['manual', ...supportedModes(p.model, p.mode)].map((mode) => [mode, MODE_LABELS[mode]]),
      ),
    state: (p) => (p.mode ? { text: p.mode } : null),
    command: (p, value) => {
      const mode = String(value);
      if (mode === 'manual') {
        // No "manual" mode on the purifier: choosing a fan speed leaves the
        // automatic modes. Keep the current speed, the lowest one otherwise.
        const speed = p.fanSpeed >= 1 && p.fanSpeed <= 3 ? p.fanSpeed : 1;
        return {
          code: COMMAND_CODES.FAN_SPEED,
          value: speed,
          patch: { mode: 'manual', fanSpeed: speed },
        };
      }
      if (MODE_VALUES[mode] === undefined) {
        throw new Error(`Unknown Coway mode "${mode}"`);
      }
      return { code: COMMAND_CODES.MODE, value: MODE_VALUES[mode], patch: { mode } };
    },
  },
  {
    key: FEATURE.FAN_SPEED,
    name: 'Fan speed',
    available: (p) => p.fanSpeed !== null,
    build: () => ({
      category: DEVICE_FEATURE_CATEGORIES.FAN,
      type: DEVICE_FEATURE_TYPES.FAN.SPEED,
      min: 1,
      max: 3,
      step: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    }),
    state: (p) => (p.fanSpeed >= 1 && p.fanSpeed <= 3 ? p.fanSpeed : null),
    command: (_p, value) => {
      const speed = Math.round(Number(value));
      if (!(speed >= 1 && speed <= 3)) {
        throw new Error(`Fan speed must be 1, 2 or 3, got ${value}`);
      }
      return {
        code: COMMAND_CODES.FAN_SPEED,
        value: speed,
        patch: { fanSpeed: speed, mode: 'manual' },
      };
    },
  },
  {
    key: FEATURE.LIGHT,
    name: 'Light',
    available: (p) => p.light !== null,
    build: () => ({
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: false,
    }),
    state: (p) => binary(lightIsOn(p)),
    command: (p, value) => {
      const raw = lightValue(p, Number(value) === 1);
      return { code: COMMAND_CODES.LIGHT, value: raw, patch: { light: raw } };
    },
  },
  {
    key: FEATURE.BUTTON_LOCK,
    name: 'Button lock',
    available: (p) => p.buttonLock !== null,
    build: () => ({
      category: DEVICE_FEATURE_CATEGORIES.CHILD_LOCK,
      type: DEVICE_FEATURE_TYPES.CHILD_LOCK.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: false,
    }),
    state: (p) => binary(p.buttonLock === 1),
    command: (_p, value) => {
      const locked = Number(value) === 1 ? 1 : 0;
      return { code: COMMAND_CODES.BUTTON_LOCK, value: locked, patch: { buttonLock: locked } };
    },
  },
  {
    key: FEATURE.TIMER,
    name: 'Off timer',
    available: (p) => p.timerRemaining !== null,
    build: () => select(TIMER_MINUTES.map((minutes) => [minutes, timerLabel(minutes)])),
    state: (p) => ({ text: String(timerOption(p.timerRemaining)) }),
    command: (_p, value) => {
      const minutes = Number(value);
      if (!TIMER_MINUTES.includes(minutes)) {
        throw new Error(`Off timer must be one of ${TIMER_MINUTES.join(', ')} minutes`);
      }
      return { code: COMMAND_CODES.TIMER, value: minutes, patch: { timerRemaining: minutes } };
    },
  },
  {
    key: FEATURE.TIMER_REMAINING,
    name: 'Off timer remaining',
    available: (p) => p.timerRemaining !== null,
    build: () => ({
      ...sensor(
        DEVICE_FEATURE_CATEGORIES.DURATION,
        DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        DEVICE_FEATURE_UNITS.MINUTES,
        TIMER_MINUTES.at(-1),
      ),
      keep_history: false,
    }),
    state: (p) => p.timerRemaining,
  },
  {
    key: FEATURE.SMART_SENSITIVITY,
    name: 'Smart mode sensitivity',
    available: (p) => p.smartSensitivity !== null,
    build: () => select(SENSITIVITY_VALUES.map((value) => [value, SENSITIVITY_LABELS[value]])),
    state: (p) =>
      SENSITIVITY_VALUES.includes(p.smartSensitivity) ? { text: String(p.smartSensitivity) } : null,
    command: (_p, value) => {
      const sensitivity = Number(value);
      if (!SENSITIVITY_VALUES.includes(sensitivity)) {
        throw new Error('Smart mode sensitivity must be 1, 2 or 3');
      }
      return {
        code: COMMAND_CODES.SMART_SENSITIVITY,
        value: sensitivity,
        patch: { smartSensitivity: sensitivity },
      };
    },
  },
  {
    key: FEATURE.PM25,
    name: 'PM2.5',
    available: (p) => p.pm25 !== null,
    build: () =>
      sensor(
        DEVICE_FEATURE_CATEGORIES.PM25_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        DEVICE_FEATURE_UNITS.MICROGRAM_PER_CUBIC_METER,
        1000,
      ),
    state: (p) => p.pm25,
  },
  {
    key: FEATURE.PM10,
    name: 'PM10',
    available: (p) => p.pm10 !== null,
    build: () =>
      sensor(
        DEVICE_FEATURE_CATEGORIES.PM10_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        DEVICE_FEATURE_UNITS.MICROGRAM_PER_CUBIC_METER,
        1000,
      ),
    state: (p) => p.pm10,
  },
  {
    key: FEATURE.CO2,
    name: 'CO2',
    available: (p) => p.co2 !== null,
    build: () =>
      sensor(
        DEVICE_FEATURE_CATEGORIES.CO2_SENSOR,
        DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        DEVICE_FEATURE_UNITS.PPM,
        5000,
      ),
    state: (p) => p.co2,
  },
  {
    key: FEATURE.VOC,
    name: 'Volatile organic compounds',
    available: (p) => p.voc !== null,
    build: () =>
      sensor(
        DEVICE_FEATURE_CATEGORIES.VOC_SENSOR,
        DEVICE_FEATURE_TYPES.VOC_SENSOR.DECIMAL,
        DEVICE_FEATURE_UNITS.PPB,
        10000,
      ),
    state: (p) => p.voc,
  },
  {
    key: FEATURE.AQI,
    name: 'Indoor air quality index',
    available: (p) => p.aqi !== null,
    build: () =>
      sensor(
        DEVICE_FEATURE_CATEGORIES.AIRQUALITY_SENSOR,
        DEVICE_FEATURE_TYPES.AIRQUALITY_SENSOR.AQI,
        DEVICE_FEATURE_UNITS.AQI,
        500,
      ),
    state: (p) => p.aqi,
  },
  {
    key: FEATURE.PRE_FILTER,
    name: 'Pre-filter remaining',
    available: (p) => p.filters.pre !== undefined,
    // The pre-filter is washable, not a HEPA or carbon filter: maintenance.
    build: () =>
      filterLife(
        DEVICE_FEATURE_CATEGORIES.MAINTENANCE,
        DEVICE_FEATURE_TYPES.MAINTENANCE.LIFE_REMAINING,
      ),
    state: (p) => p.filters.pre,
  },
  {
    key: FEATURE.MAX2_FILTER,
    name: 'MAX2 filter remaining',
    available: (p) => p.filters.max2 !== undefined,
    build: () =>
      filterLife(
        DEVICE_FEATURE_CATEGORIES.HEPA_FILTER_MONITORING,
        DEVICE_FEATURE_TYPES.FILTER_MONITORING.FILTER_LIFE_REMAINING,
      ),
    state: (p) => p.filters.max2,
  },
  {
    key: FEATURE.ODOR_FILTER,
    name: 'Odor filter remaining',
    available: (p) => p.filters.odor !== undefined,
    build: () =>
      filterLife(
        DEVICE_FEATURE_CATEGORIES.HEPA_FILTER_MONITORING,
        DEVICE_FEATURE_TYPES.FILTER_MONITORING.FILTER_LIFE_REMAINING,
      ),
    state: (p) => p.filters.odor,
  },
];

const FEATURES_BY_KEY = new Map(FEATURES.map((feature) => [feature.key, feature]));

export function purifierIds(gladys, serial) {
  return gladys.externalIds(DEVICE_TYPE, serial);
}

export function deviceExternalId(gladys, purifier) {
  return purifierIds(gladys, purifier.serial).device;
}

export function featureExternalId(gladys, purifier, key) {
  return purifierIds(gladys, purifier.serial).feature(key);
}

/**
 * Discovery payload of one purifier.
 */
export function buildDevice(gladys, purifier) {
  const ids = purifierIds(gladys, purifier.serial);
  return {
    name: purifier.name,
    external_id: ids.device,
    // Refreshed by the integration's own timer (one cloud call for the whole
    // account), not by the Gladys poll scheduler.
    should_poll: false,
    params: [
      { name: 'serial', value: purifier.serial },
      ...(purifier.model ? [{ name: 'model', value: purifier.model }] : []),
    ],
    features: FEATURES.filter((feature) => feature.available(purifier)).map((feature) => ({
      name: feature.name,
      external_id: ids.feature(feature.key),
      ...feature.build(purifier),
    })),
  };
}

/**
 * States of every published feature of a purifier, in the publishStates
 * format. Unknown values are skipped, never published as 0.
 */
export function buildStates(gladys, purifier) {
  const ids = purifierIds(gladys, purifier.serial);
  const states = [];
  for (const feature of FEATURES) {
    if (!feature.available(purifier)) {
      continue;
    }
    const state = feature.state(purifier);
    if (state === null || state === undefined) {
      continue;
    }
    const entry = { device_feature_external_id: ids.feature(feature.key) };
    if (typeof state === 'object') {
      entry.text = state.text;
    } else {
      entry.state = state;
    }
    states.push(entry);
  }
  return states;
}

/**
 * Coway command matching a Gladys command on a feature, or an error when the
 * feature is read-only.
 */
export function commandFor(purifier, featureKey, value) {
  const feature = FEATURES_BY_KEY.get(featureKey);
  if (!feature || typeof feature.command !== 'function') {
    throw new Error(`The feature "${featureKey}" cannot be controlled`);
  }
  return feature.command(purifier, value);
}
