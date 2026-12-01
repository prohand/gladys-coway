// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Coway IoCare+ account (no default in the manifest).
  username: '',
  password: '',
  // Answer "later" when Coway asks for a password change (password older
  // than 60 days), like the Home Assistant integration's option.
  skip_password_change: false,
  // Seconds between two reads of the purifiers. Coway blocks the accounts
  // that call it too often: one minute at least.
  poll_frequency: 120,
  // Remaining life (%) under which the "filter to replace" trigger fires.
  filter_alert_threshold: 10,
};

export const MIN_POLL_FREQUENCY = 60;
export const MAX_POLL_FREQUENCY = 3600;

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    username: String(raw.username ?? '').trim(),
    password: String(raw.password ?? ''),
    // A form may send the boolean as a string.
    skip_password_change: raw.skip_password_change === true || raw.skip_password_change === 'true',
    poll_frequency: clamp(
      raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency,
      MIN_POLL_FREQUENCY,
      MAX_POLL_FREQUENCY,
      DEFAULT_CONFIG.poll_frequency,
    ),
    filter_alert_threshold: clamp(
      raw.filter_alert_threshold ?? DEFAULT_CONFIG.filter_alert_threshold,
      0,
      100,
      DEFAULT_CONFIG.filter_alert_threshold,
    ),
  };
}

export function hasCredentials(config) {
  return Boolean(config.username && config.password);
}
