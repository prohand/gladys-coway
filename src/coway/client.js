// -----------------------------------------------------------------------------
// Coway IoCare cloud client.
//
// A JavaScript port of the flow the Home Assistant integration uses (through
// the cowayaio / pycoway libraries):
//   1. sign in on the Coway account Keycloak page (e-mail + password), which
//      redirects to the IoCare app with an authorization code;
//   2. exchange the code for an access token (1 hour) and a refresh token;
//   3. read the account country and its places (homes), then the purifiers of
//      every place, their status, air quality and filters;
//   4. send the commands to the control-status endpoint.
//
// Coway blocks an account that signs in too often (about 24 hours): the
// client signs in once, then refreshes the token, and signs in again only
// when Coway refuses the token.
//
// `fetch` is injectable so the tests replay recorded answers without network.
// The tokens and the password are never logged.
// -----------------------------------------------------------------------------

import {
  ACCEPT_LANGUAGE,
  CLIENT_ID,
  CLIENT_NAME,
  DEFAULT_TOKEN_LIFETIME_S,
  ENDPOINTS,
  ERROR_MESSAGES,
  IOT_DEVICES_CACHE_MS,
  PATHS,
  PURIFIER_CATEGORY,
  REQUEST_TIMEOUT_MS,
  TOKEN_REFRESH_MARGIN_S,
  TR_CODES,
  USER_AGENT,
} from './constants.js';
import {
  CowayAuthError,
  CowayError,
  CowayMaintenanceError,
  CowayPasswordExpiredError,
  CowayRateLimitedError,
  CowayTokenRejectedError,
} from './errors.js';
import { findFormAction, hasInvalidCredentialsMessage, pageTitle, parsePurifier } from './parse.js';

const PASSWORD_CHANGE_TITLE = 'Coway - Password change message';
const TOKEN_REJECTED = new Set([ERROR_MESSAGES.BAD_TOKEN, ERROR_MESSAGES.EXPIRED_TOKEN]);
const MAX_REDIRECTS = 10;
const BROWSER_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function apiMessage(payload) {
  if (!isObject(payload)) {
    return undefined;
  }
  if (isObject(payload.error)) {
    return payload.error.message;
  }
  return typeof payload.error === 'string' ? payload.error : payload.message;
}

function defaultTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export class CowayClient {
  /**
   * @param {object} options
   * @param {string} options.username Coway account e-mail (or phone number)
   * @param {string} options.password Coway account password
   * @param {boolean} [options.skipPasswordChange] answer "later" when Coway
   *   asks for a password change instead of failing
   * @param {typeof fetch} [options.fetch] HTTP implementation (tests)
   * @param {string} [options.timezone] IANA time zone sent to Coway
   * @param {() => number} [options.now] clock (tests)
   */
  constructor({
    username,
    password,
    skipPasswordChange = false,
    fetch = globalThis.fetch,
    timezone = defaultTimezone(),
    now = () => Date.now(),
  }) {
    this.username = username;
    this.password = password;
    this.skipPasswordChange = skipPasswordChange;
    this.fetch = fetch;
    this.timezone = timezone;
    this.now = now;
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpiresAt = 0;
    this.countryCode = null;
    this.places = null;
    this.cookies = new Map();
    this.inventory = null;
    this.inventoryFetchedAt = 0;
    this.tokenTask = null;
  }

  // --- HTTP ------------------------------------------------------------------

  async request(url, { method = 'GET', headers = {}, query, body, cookies = false } = {}) {
    const target = new URL(url);
    for (const [key, value] of Object.entries(query ?? {})) {
      target.searchParams.set(key, String(value));
    }
    const allHeaders = { ...headers };
    if (cookies && this.cookies.size > 0) {
      allHeaders.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    }
    let response;
    try {
      response = await this.fetch(target.toString(), {
        method,
        headers: allHeaders,
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new CowayError(`Cannot reach Coway (${target.host}): ${err.message}`, 'network');
    }
    if (cookies) {
      this.storeCookies(response);
    }
    return response;
  }

  storeCookies(response) {
    const headers = response.headers;
    const setCookies =
      typeof headers.getSetCookie === 'function'
        ? headers.getSetCookie()
        : [headers.get('set-cookie')].filter(Boolean);
    for (const line of setCookies) {
      const [pair, ...attributes] = line.split(';');
      const separator = pair.indexOf('=');
      if (separator <= 0) {
        continue;
      }
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      const expired = attributes.some((attr) => /^\s*max-age\s*=\s*(0|-\d+)\s*$/i.test(attr));
      if (expired || value === '') {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  /**
   * Browse the sign-in pages like a browser: keep the cookies and follow the
   * redirections, but stop at the IoCare redirection, which carries the
   * authorization code.
   */
  async browse(url, { method = 'GET', headers = {}, body } = {}) {
    let current = url;
    let init = { method, headers, body };
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await this.request(current, { ...init, cookies: true });
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        const next = new URL(location, current).toString();
        if (next.startsWith(ENDPOINTS.REDIRECT_URL)) {
          return { status: response.status, code: new URL(next).searchParams.get('code') };
        }
        current = next;
        init = { method: 'GET', headers: { 'user-agent': USER_AGENT, accept: BROWSER_ACCEPT } };
        continue;
      }
      return { status: response.status, html: await response.text() };
    }
    throw new CowayError('Too many redirections during the Coway sign-in');
  }

  /**
   * Call a JSON endpoint of the API. Throws on every error answer.
   */
  async json(url, options = {}) {
    const response = await this.request(url, options);
    const text = await response.text();
    let payload;
    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      if (response.status === 503) {
        throw new CowayMaintenanceError('Coway servers are under maintenance');
      }
      throw new CowayError(`Coway answered HTTP ${response.status} with an unreadable body`);
    }
    const message = apiMessage(payload);
    if (TOKEN_REJECTED.has(message)) {
      throw new CowayTokenRejectedError(`Coway refused the access token: ${message}`);
    }
    if (isObject(payload?.data) && 'maintainInfos' in payload.data) {
      throw new CowayMaintenanceError('Coway servers are under maintenance');
    }
    if (response.status !== 200 || !isObject(payload) || 'error' in payload) {
      if (response.status === 503) {
        throw new CowayMaintenanceError('Coway servers are under maintenance');
      }
      const error = new CowayError(
        `Coway API error (HTTP ${response.status}): ${message ?? 'unexpected answer'}`,
      );
      error.apiMessage = message;
      throw error;
    }
    return payload;
  }

  authHeaders(extra = {}) {
    return {
      'content-type': 'application/json',
      accept: '*/*',
      'accept-language': ACCEPT_LANGUAGE,
      'user-agent': USER_AGENT,
      authorization: `Bearer ${this.accessToken}`,
      ...extra,
    };
  }

  // --- Authentication --------------------------------------------------------

  /**
   * Full sign-in: authorization code, tokens, country and places.
   */
  async login() {
    if (!this.username || !this.password) {
      throw new CowayAuthError('The Coway e-mail and password are not configured');
    }
    const code = await this.authorizationCode();
    let token;
    try {
      token = await this.json(`${ENDPOINTS.BASE_URI}${PATHS.TOKEN}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': USER_AGENT,
          'accept-language': ACCEPT_LANGUAGE,
        },
        body: JSON.stringify({ authCode: code, redirectUrl: ENDPOINTS.REDIRECT_URL }),
      });
    } catch (err) {
      if (err.apiMessage === ERROR_MESSAGES.INVALID_GRANT) {
        throw new CowayRateLimitedError(
          'Coway refused the sign-in: the account is probably blocked for 24 hours',
        );
      }
      throw err;
    }
    this.storeTokens(token.data);
    await this.loadAccount();
  }

  async authorizationCode() {
    this.cookies.clear();
    const signInPage = await this.browse(
      `${ENDPOINTS.OAUTH_URL}?${new URLSearchParams({
        auth_type: '0',
        response_type: 'code',
        client_id: CLIENT_ID,
        redirect_uri: ENDPOINTS.REDIRECT_URL,
        ui_locales: 'en',
      })}`,
      { headers: { 'user-agent': USER_AGENT, accept: BROWSER_ACCEPT, 'accept-language': 'en' } },
    );
    if (signInPage.code) {
      return signInPage.code;
    }
    if (signInPage.status === 503) {
      throw new CowayMaintenanceError('Coway servers are under maintenance');
    }
    const loginUrl = signInPage.status === 200 && findFormAction(signInPage.html, 'kc-form-login');
    if (!loginUrl) {
      throw new CowayError(`Coway did not return its sign-in form (HTTP ${signInPage.status})`);
    }

    const formHeaders = {
      'content-type': 'application/x-www-form-urlencoded',
      'user-agent': USER_AGENT,
    };
    let result = await this.browse(loginUrl, {
      method: 'POST',
      headers: formHeaders,
      body: new URLSearchParams({
        clientName: CLIENT_NAME,
        termAgreementStatus: '',
        idp: '',
        username: this.username,
        password: this.password,
        rememberMe: 'on',
      }).toString(),
    });

    if (!result.code && pageTitle(result.html) === PASSWORD_CHANGE_TITLE) {
      if (!this.skipPasswordChange) {
        throw new CowayPasswordExpiredError(
          'Coway asks for a password change (password older than 60 days)',
        );
      }
      const skipUrl = findFormAction(result.html, 'kc-password-change-form');
      if (!skipUrl) {
        throw new CowayError('Coway asked for a password change without its form');
      }
      result = await this.browse(skipUrl, {
        method: 'POST',
        headers: formHeaders,
        body: new URLSearchParams({
          cmd: 'change_next_time',
          checkPasswordNeededYn: 'Y',
          current_password: '',
          new_password: '',
          new_password_confirm: '',
        }).toString(),
      });
    }
    if (!result.code && hasInvalidCredentialsMessage(result.html)) {
      throw new CowayAuthError('Coway refused the e-mail or the password');
    }
    if (!result.code) {
      throw new CowayAuthError('Coway did not return an authorization code');
    }
    return result.code;
  }

  storeTokens(data) {
    if (!data?.accessToken || !data?.refreshToken) {
      throw new CowayError('Coway did not return the access and refresh tokens');
    }
    const lifetime = Number(data.expiresIn ?? data.expires_in);
    this.accessToken = data.accessToken;
    this.refreshToken = data.refreshToken;
    this.tokenExpiresAt = this.now() + (lifetime > 0 ? lifetime : DEFAULT_TOKEN_LIFETIME_S) * 1000;
  }

  async loadAccount() {
    const info = await this.json(`${ENDPOINTS.BASE_URI}${PATHS.USER_INFO}`, {
      headers: this.authHeaders({ region: 'NUS' }),
    });
    const countryCode = info.data?.memberInfo?.countryCode;
    if (!countryCode) {
      throw new CowayError('Coway did not return the country of the account');
    }
    this.countryCode = String(countryCode);
    const places = await this.json(`${ENDPOINTS.BASE_URI}${PATHS.PLACES}`, {
      headers: this.authHeaders({ region: 'NUS' }),
      query: {
        countryCode: this.countryCode,
        langCd: 'en',
        pageIndex: '1',
        pageSize: '20',
        timezoneId: this.timezone,
      },
    });
    this.places = Array.isArray(places.data?.content) ? places.data.content : [];
  }

  async refresh() {
    try {
      const token = await this.json(`${ENDPOINTS.BASE_URI}${PATHS.REFRESH_TOKEN}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: '*/*',
          'accept-language': ACCEPT_LANGUAGE,
          'user-agent': USER_AGENT,
        },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });
      this.storeTokens(token.data);
    } catch (err) {
      if (err instanceof CowayMaintenanceError) {
        throw err;
      }
      // An expired or revoked refresh token: sign in again.
      await this.login();
    }
  }

  /**
   * Make sure a valid access token is available. Concurrent callers (a poll
   * and a command) share the same sign-in or refresh instead of each running
   * their own, which would trip the Coway rate limiter.
   */
  async ensureToken({ force = false } = {}) {
    if (this.tokenTask) {
      return this.tokenTask;
    }
    let task;
    if (force || !this.accessToken || !this.refreshToken || !this.places) {
      task = this.login();
    } else if (this.tokenExpiresAt - this.now() < TOKEN_REFRESH_MARGIN_S * 1000) {
      task = this.refresh();
    } else {
      return undefined;
    }
    this.tokenTask = task.finally(() => {
      this.tokenTask = null;
    });
    return this.tokenTask;
  }

  /**
   * Run an authenticated operation; when Coway refuses the token before its
   * expiry (a revoked session), sign in again once and retry.
   */
  async authenticated(operation) {
    await this.ensureToken();
    try {
      return await operation();
    } catch (err) {
      if (!(err instanceof CowayTokenRejectedError)) {
        throw err;
      }
    }
    await this.ensureToken({ force: true });
    return operation();
  }

  // --- Purifiers -------------------------------------------------------------

  iotQuery(serial, iot) {
    return {
      devId: serial,
      barcode: serial,
      mqttDevice: String(iot.mqtt),
      dvcBrandCd: iot.brand,
      dvcTypeCd: iot.type,
      deviceType: iot.type,
      prodName: iot.productName,
      orderNo: iot.orderNo,
      membershipYn: 'N',
      selfYn: iot.selfManage,
      sellTypeCd: iot.sellType,
      admdongCd: iot.admdong,
      stationCd: iot.station,
    };
  }

  async iotInventory() {
    if (this.inventory && this.now() - this.inventoryFetchedAt < IOT_DEVICES_CACHE_MS) {
      return this.inventory;
    }
    try {
      const response = await this.json(`${ENDPOINTS.IOT_BASE_URI}${PATHS.IOT_USER_DEVICES}`, {
        headers: this.authHeaders({ profile: 'prod', trcode: TR_CODES.USER_DEVICES }),
        query: { pageIndex: '0', pageSize: '100' },
      });
      const byBarcode = new Map();
      for (const device of response.data?.deviceInfos ?? []) {
        if (device.barcode) {
          byBarcode.set(String(device.barcode), device);
        }
      }
      if (byBarcode.size > 0) {
        this.inventory = byBarcode;
        this.inventoryFetchedAt = this.now();
      }
      return byBarcode;
    } catch (err) {
      if (err instanceof CowayTokenRejectedError || err instanceof CowayMaintenanceError) {
        throw err;
      }
      // Optional enrichment: the purifiers still read without it.
      return new Map();
    }
  }

  async placeDevices(place) {
    const response = await this.json(
      `${ENDPOINTS.BASE_URI}${PATHS.PLACES}/${encodeURIComponent(place.placeId)}/devices`,
      {
        headers: this.authHeaders({ region: 'NUS' }),
        query: { pageIndex: '0', pageSize: '100' },
      },
    );
    const devices = response.data?.content ?? [];
    return devices.filter((device) => device.categoryName === PURIFIER_CATEGORY);
  }

  async supplies(device) {
    const serial = device.deviceSerial || device.barcode;
    try {
      const response = await this.json(
        `${ENDPOINTS.SECONDARY_BASE}${PATHS.PLACES}/${encodeURIComponent(device.placeId)}/devices/${encodeURIComponent(serial)}/supplies`,
        {
          headers: this.authHeaders({ region: 'NUS', accept: 'application/json, text/plain, */*' }),
          query: { membershipYn: 'N', membershipType: '', langCd: 'en' },
        },
      );
      return response.data?.suppliesList ?? [];
    } catch (err) {
      if (err instanceof CowayTokenRejectedError || err instanceof CowayMaintenanceError) {
        throw err;
      }
      // The air home answer carries the filters too: fall back on it.
      return undefined;
    }
  }

  async readPurifier(device) {
    const draft = parsePurifier({ device });
    const query = this.iotQuery(draft.serial, draft.iot);
    const iotHeaders = (trcode) => this.authHeaders({ profile: 'prod', trcode });
    const [control, air, supplies] = await Promise.all([
      this.json(
        `${ENDPOINTS.IOT_BASE_URI}${PATHS.IOT_DEVICES}/${encodeURIComponent(draft.serial)}/control`,
        { headers: iotHeaders(TR_CODES.DEVICE_CONTROL), query },
      ),
      this.json(
        `${ENDPOINTS.IOT_BASE_URI}${PATHS.IOT_AIR_DEVICES}/${encodeURIComponent(draft.serial)}/home`,
        { headers: iotHeaders(TR_CODES.AIR_HOME), query },
      ),
      this.supplies(device),
    ]);
    return parsePurifier({ device, control: control.data, air: air.data, supplies });
  }

  /**
   * Every purifier of the account, with its current status. A purifier whose
   * status cannot be read is returned with `online: false` and `error`, so
   * one unplugged device does not hide the others.
   */
  async getPurifiers() {
    return this.authenticated(async () => {
      const devices = [];
      for (const place of this.places ?? []) {
        if (Number(place.deviceCnt) > 0) {
          devices.push(...(await this.placeDevices(place)));
        }
      }
      const inventory = await this.iotInventory();
      const purifiers = [];
      for (const device of devices) {
        const serial = String(device.deviceSerial || device.barcode || '');
        if (!serial) {
          continue;
        }
        // The place list lacks some fields the IoT endpoints expect (brand,
        // type, order number...): complete them from the inventory.
        const enriched = { ...device };
        for (const [key, value] of Object.entries(inventory.get(serial) ?? {})) {
          if (enriched[key] === undefined || enriched[key] === null) {
            enriched[key] = value;
          }
        }
        try {
          purifiers.push(await this.readPurifier(enriched));
        } catch (err) {
          if (err instanceof CowayTokenRejectedError || err instanceof CowayMaintenanceError) {
            throw err;
          }
          purifiers.push({ ...parsePurifier({ device: enriched }), online: false, error: err });
        }
      }
      return purifiers;
    });
  }

  /**
   * Send one command (attribute code + value) to a purifier.
   */
  async control(purifier, code, value) {
    return this.authenticated(async () => {
      const response = await this.request(
        `${ENDPOINTS.BASE_URI}${PATHS.PLACES}/${encodeURIComponent(purifier.placeId)}/devices/${encodeURIComponent(purifier.serial)}/control-status`,
        {
          method: 'POST',
          headers: this.authHeaders({ region: 'NUS' }),
          body: JSON.stringify({
            attributes: { [code]: String(value) },
            isMultiControl: false,
            refreshFlag: false,
          }),
        },
      );
      const text = await response.text();
      let payload;
      try {
        payload = JSON.parse(text);
      } catch {
        throw new CowayError(`Coway refused the command (HTTP ${response.status})`);
      }
      if (TOKEN_REJECTED.has(apiMessage(payload))) {
        throw new CowayTokenRejectedError('Coway refused the access token');
      }
      if (isObject(payload?.data) && 'maintainInfos' in payload.data) {
        throw new CowayMaintenanceError('Coway servers are under maintenance');
      }
      if (response.status !== 200 || !isObject(payload)) {
        throw new CowayError(`Coway refused the command (HTTP ${response.status})`);
      }
      if (payload.header?.error_code !== undefined) {
        throw new CowayError(
          `Coway refused the command: ${payload.header.error_code} ${payload.header.error_text ?? ''}`.trim(),
        );
      }
      if (payload.code !== undefined && payload.code !== 'S1000') {
        throw new CowayError(`Coway refused the command: ${payload.code} ${payload.message ?? ''}`);
      }
      return payload;
    });
  }
}
