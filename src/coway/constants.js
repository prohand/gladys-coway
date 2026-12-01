// -----------------------------------------------------------------------------
// Constants of the Coway IoCare cloud API.
//
// Coway publishes no public API: these values are the ones the IoCare+ mobile
// app uses, as documented by the open-source libraries the Home Assistant
// integration relies on (cowayaio, then its maintained fork pycoway). Keep
// them in one place: when Coway changes something, this is the file to edit.
// -----------------------------------------------------------------------------

export const ENDPOINTS = {
  // Keycloak (OpenID Connect) sign-in page of the Coway account.
  OAUTH_URL: 'https://id.coway.com/auth/realms/cw-account/protocol/openid-connect/auth',
  // Where Keycloak sends the authorization code: never loaded, the code is
  // read from the redirection itself.
  REDIRECT_URL: 'https://iocare-redirect.iotsvc.coway.com/redirect_bridge_empty.html',
  BASE_URI: 'https://iocare.iotsvc.coway.com/api/v1',
  IOT_BASE_URI: 'https://iocareapi.iot.coway.com/api/v1',
  SECONDARY_BASE: 'https://iocare2.coway.com/api/proxy/api/v1',
};

export const PATHS = {
  TOKEN: '/com/token',
  REFRESH_TOKEN: '/com/refresh-token',
  USER_INFO: '/com/my-info',
  PLACES: '/com/places',
  IOT_USER_DEVICES: '/com/user-devices',
  IOT_DEVICES: '/com/devices',
  IOT_AIR_DEVICES: '/air/devices',
};

// Transaction codes the IoT JSON API expects in the `trcode` header.
export const TR_CODES = {
  USER_DEVICES: 'CWIG0304',
  DEVICE_CONTROL: 'CWIG0602',
  AIR_HOME: 'CWIA0120',
};

export const CLIENT_ID = 'cwid-prd-iocare-plus-25MJGcYX';
export const CLIENT_NAME = 'IOCARE';
export const USER_AGENT = 'GladysCoway';
export const ACCEPT_LANGUAGE = 'en-US,en;q=0.9';

// Category name Coway gives its air purifiers (Korean for "purifier").
export const PURIFIER_CATEGORY = '청정기';

// Error messages the API answers with, compared verbatim.
export const ERROR_MESSAGES = {
  BAD_TOKEN: 'Unauthenticated (crypto/rsa: verification error)',
  EXPIRED_TOKEN: 'Unauthenticated (Token is expired)',
  INVALID_REFRESH_TOKEN:
    '통합회원 토큰 갱신 오류 (error: invalid_grant)(error_desc: Invalid refresh token)',
  INVALID_GRANT: '통합회원 토큰 발급 오류 (error: invalid_grant)(error_desc: Code not valid)',
};

// Attribute codes of the control-status endpoint (read and write).
export const COMMAND_CODES = {
  POWER: '0001',
  MODE: '0002',
  FAN_SPEED: '0003',
  LIGHT: '0007',
  TIMER: '0008',
  SMART_SENSITIVITY: '000A',
  BUTTON_LOCK: '0024',
};

// Values of the MODE attribute. Any other value means a manual fan speed.
export const MODE_VALUES = {
  auto: 1,
  night: 2,
  rapid: 5,
  eco: 6,
};

// Off-timer durations the purifiers accept, in minutes (0 = no timer).
export const TIMER_MINUTES = [0, 60, 120, 240, 480];

// Smart mode sensitivity: 1 = sensitive, 2 = moderate, 3 = insensitive.
export const SENSITIVITY_VALUES = [1, 2, 3];

// Indoor air quality grade reported by the purifier.
export const AIR_QUALITY_GRADES = {
  1: 'good',
  2: 'moderate',
  3: 'unhealthy',
  4: 'very_unhealthy',
};

// Access tokens live one hour unless the API says otherwise; they are
// refreshed five minutes before they expire.
export const DEFAULT_TOKEN_LIFETIME_S = 3600;
export const TOKEN_REFRESH_MARGIN_S = 300;

// Device inventory fields (brand, type, order number...) barely change:
// fetched at most once an hour.
export const IOT_DEVICES_CACHE_MS = 60 * 60 * 1000;

export const REQUEST_TIMEOUT_MS = 30 * 1000;
