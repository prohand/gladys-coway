// -----------------------------------------------------------------------------
// A fake Coway cloud for the tests: a `fetch` implementation answering like
// the IoCare servers (sign-in pages, tokens, places, purifiers, commands),
// with the payload shapes documented by the Home Assistant libraries. No
// network: the tests never leave the process.
// -----------------------------------------------------------------------------

import { ENDPOINTS, ERROR_MESSAGES } from '../../src/coway/constants.js';

export const LOGIN_ACTION =
  'https://id.coway.com/auth/realms/cw-account/login-actions/authenticate?session_code=abc&execution=42';
const SKIP_ACTION = 'https://id.coway.com/auth/realms/cw-account/login-actions/required-action';

export const USERNAME = 'me@example.com';
export const PASSWORD = 'secret-password';

function html(body, { status = 200, headers = {} } = {}) {
  return new Response(body, { status, headers: { 'content-type': 'text/html', ...headers } });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function redirect(location, headers = {}) {
  return new Response(null, { status: 302, headers: { location, ...headers } });
}

export function defaultPurifier() {
  return {
    device: {
      deviceSerial: 'SERIAL1',
      dvcNick: 'Living room',
      categoryName: '청정기',
      placeId: 'place-1',
      productModel: 'AP-1512HHS',
      prodName: 'AIRMEGA AP-1512HHS',
    },
    inventory: { barcode: 'SERIAL1', dvcBrandCd: 'MG', dvcTypeCd: '004', ordNo: 'ORD1' },
    status: {
      '0001': '1',
      '0002': '1',
      '0003': '2',
      '0007': '2',
      '0008': '0',
      '000A': '2',
      '0024': '0',
    },
    netStatus: true,
    iaq: { dustpm25: '12', dustpm10: '20', co2: '', vocs: '', inairquality: '35' },
    dustPollution: '1',
    supplies: [
      { supplyNm: 'Pre-Filter', filterRemain: 80 },
      { supplyNm: 'MAX2 Filter', filterRemain: 55 },
    ],
  };
}

/**
 * @param {object} [options]
 * @param {boolean} [options.passwordExpired] answer the password change page
 * @param {boolean} [options.rateLimited] refuse the token exchange
 */
export function createFakeCoway(options = {}) {
  const coway = {
    options,
    purifiers: [defaultPurifier()],
    // A water purifier on the same account: must be ignored.
    otherDevices: [{ deviceSerial: 'WATER1', categoryName: '정수기', placeId: 'place-1' }],
    calls: [],
    controls: [],
    logins: 0,
    tokenCounter: 0,
    accessToken: null,
    refreshToken: null,
    offlineSerials: new Set(),
  };

  function issueTokens() {
    coway.tokenCounter += 1;
    coway.accessToken = `access-${coway.tokenCounter}`;
    coway.refreshToken = `refresh-${coway.tokenCounter}`;
    return {
      data: {
        accessToken: coway.accessToken,
        refreshToken: coway.refreshToken,
        expiresIn: 3600,
      },
    };
  }

  coway.revokeToken = () => {
    coway.accessToken = 'revoked';
  };

  const authorized = (headers) => headers.authorization === `Bearer ${coway.accessToken}`;
  const findPurifier = (serial) => coway.purifiers.find((p) => p.device.deviceSerial === serial);

  coway.fetch = async (url, init = {}) => {
    const target = new URL(url);
    const method = init.method ?? 'GET';
    const headers = Object.fromEntries(
      Object.entries(init.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
    );
    coway.calls.push({ method, url: `${target.origin}${target.pathname}`, query: target.search });

    // --- Sign-in pages ------------------------------------------------------
    if (url.startsWith(ENDPOINTS.OAUTH_URL)) {
      return html(
        `<html><head><title>Sign in</title></head><body>
          <form id="kc-form-login" class="form" action="${LOGIN_ACTION.replace(/&/g, '&amp;')}" method="post"></form>
        </body></html>`,
        { headers: { 'set-cookie': 'AUTH_SESSION_ID=session-1; Path=/; Secure' } },
      );
    }
    if (url === LOGIN_ACTION && method === 'POST') {
      if (!String(headers.cookie).includes('AUTH_SESSION_ID=session-1')) {
        return html('<html><title>Cookie not found</title></html>', { status: 400 });
      }
      const form = new URLSearchParams(init.body);
      if (form.get('username') !== USERNAME || form.get('password') !== PASSWORD) {
        return html(
          '<html><title>Sign in</title><p class="member_error_msg">Your ID or password is incorrect.</p></html>',
        );
      }
      if (options.passwordExpired) {
        return html(
          `<html><head><title>Coway - Password change message</title></head>
            <form id="kc-password-change-form" action="${SKIP_ACTION}"></form></html>`,
        );
      }
      // Keycloak goes through an intermediate page before the app redirect.
      return redirect('/auth/realms/cw-account/login-actions/next');
    }
    if (target.pathname === '/auth/realms/cw-account/login-actions/next') {
      return redirect(`${ENDPOINTS.REDIRECT_URL}?state=x&code=auth-code-1`);
    }
    if (url === SKIP_ACTION && method === 'POST') {
      const form = new URLSearchParams(init.body);
      assertEqual(form.get('cmd'), 'change_next_time');
      return redirect(`${ENDPOINTS.REDIRECT_URL}?code=auth-code-2`);
    }

    // --- Tokens -------------------------------------------------------------
    if (url === `${ENDPOINTS.BASE_URI}/com/token`) {
      const body = JSON.parse(init.body);
      if (options.rateLimited) {
        return json({ error: { message: ERROR_MESSAGES.INVALID_GRANT } }, 400);
      }
      assertEqual(body.redirectUrl, ENDPOINTS.REDIRECT_URL);
      coway.logins += 1;
      return json(issueTokens());
    }
    if (url === `${ENDPOINTS.BASE_URI}/com/refresh-token`) {
      const body = JSON.parse(init.body);
      if (body.refreshToken !== coway.refreshToken) {
        return json({ error: { message: ERROR_MESSAGES.INVALID_REFRESH_TOKEN } });
      }
      return json(issueTokens());
    }

    // --- Authenticated API ----------------------------------------------------
    if (!authorized(headers)) {
      return json({ message: ERROR_MESSAGES.BAD_TOKEN }, 401);
    }
    const path = target.pathname;
    if (path === '/api/v1/com/my-info') {
      return json({ data: { memberInfo: { countryCode: 'FR' } } });
    }
    if (path === '/api/v1/com/places') {
      return json({ data: { content: [{ placeId: 'place-1', placeName: 'Home', deviceCnt: 2 }] } });
    }
    if (path === '/api/v1/com/places/place-1/devices' && target.host.startsWith('iocare.')) {
      return json({
        data: { content: [...coway.purifiers.map((p) => p.device), ...coway.otherDevices] },
      });
    }
    if (path === '/api/v1/com/user-devices') {
      assertEqual(headers.trcode, 'CWIG0304');
      return json({ data: { deviceInfos: coway.purifiers.map((p) => p.inventory) } });
    }
    let match = path.match(/^\/api\/v1\/com\/devices\/([^/]+)\/control$/);
    if (match) {
      assertEqual(headers.trcode, 'CWIG0602');
      const purifier = findPurifier(match[1]);
      if (coway.offlineSerials.has(match[1])) {
        return json({ error: { message: 'device offline' } }, 500);
      }
      return json({ data: { controlStatus: purifier.status, netStatus: purifier.netStatus } });
    }
    match = path.match(/^\/api\/v1\/air\/devices\/([^/]+)\/home$/);
    if (match) {
      assertEqual(headers.trcode, 'CWIA0120');
      const purifier = findPurifier(match[1]);
      return json({
        data: {
          IAQ: purifier.iaq,
          prodStatus: { dustPollution: purifier.dustPollution },
          filterList: [],
        },
      });
    }
    match = path.match(/^\/api\/proxy\/api\/v1\/com\/places\/[^/]+\/devices\/([^/]+)\/supplies$/);
    if (match) {
      return json({ data: { suppliesList: findPurifier(match[1]).supplies } });
    }
    match = path.match(/^\/api\/v1\/com\/places\/[^/]+\/devices\/([^/]+)\/control-status$/);
    if (match && method === 'POST') {
      const body = JSON.parse(init.body);
      const purifier = findPurifier(match[1]);
      coway.controls.push({ serial: match[1], attributes: body.attributes });
      Object.assign(purifier.status, body.attributes);
      return json({ code: 'S1000', message: 'OK' });
    }
    return json({ message: `Unexpected ${method} ${url}` }, 404);
  };

  return coway;
}

function assertEqual(actual, expected) {
  if (actual !== expected) {
    throw new Error(`Fake Coway: expected ${expected}, got ${actual}`);
  }
}
