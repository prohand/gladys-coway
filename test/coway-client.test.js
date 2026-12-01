import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CowayClient } from '../src/coway/client.js';
import {
  CowayAuthError,
  CowayPasswordExpiredError,
  CowayRateLimitedError,
} from '../src/coway/errors.js';
import { COMMAND_CODES } from '../src/coway/constants.js';
import { createFakeCoway, PASSWORD, USERNAME } from './helpers/fakeCoway.js';

function clientFor(coway, overrides = {}) {
  return new CowayClient({
    username: USERNAME,
    password: PASSWORD,
    fetch: coway.fetch,
    timezone: 'Europe/Paris',
    ...overrides,
  });
}

test('signs in through the Keycloak form and reads the purifiers', async () => {
  const coway = createFakeCoway();
  const client = clientFor(coway);
  const purifiers = await client.getPurifiers();

  assert.equal(coway.logins, 1);
  assert.equal(client.countryCode, 'FR');
  // The water purifier of the account is ignored.
  assert.equal(purifiers.length, 1);
  const [purifier] = purifiers;
  assert.equal(purifier.serial, 'SERIAL1');
  assert.equal(purifier.placeId, 'place-1');
  assert.equal(purifier.name, 'Living room');
  assert.equal(purifier.online, true);
  assert.equal(purifier.power, true);
  assert.equal(purifier.mode, 'auto');
  assert.equal(purifier.fanSpeed, 2);
  assert.equal(purifier.pm25, 12);
  assert.equal(purifier.pm10, 20);
  assert.equal(purifier.co2, null, 'an empty reading is unknown, not 0');
  assert.equal(purifier.aqi, 35);
  assert.equal(purifier.grade, 'good');
  assert.deepEqual(purifier.filters, { pre: 80, max2: 55 });
  // The IoT endpoints received the inventory fields.
  const control = coway.calls.find((call) => call.url.endsWith('/SERIAL1/control'));
  assert.match(control.query, /dvcBrandCd=MG/);
  assert.match(control.query, /orderNo=ORD1/);
});

test('reuses the token, then refreshes it before it expires', async () => {
  const coway = createFakeCoway();
  let now = 0;
  const client = clientFor(coway, { now: () => now });
  await client.getPurifiers();
  await client.getPurifiers();
  assert.equal(coway.logins, 1);
  assert.equal(coway.tokenCounter, 1);

  now = 56 * 60 * 1000; // less than 5 minutes left
  await client.getPurifiers();
  assert.equal(coway.logins, 1, 'refreshed, not signed in again');
  assert.equal(coway.tokenCounter, 2);
});

test('signs in again once when Coway revokes the token', async () => {
  const coway = createFakeCoway();
  const client = clientFor(coway);
  await client.getPurifiers();
  coway.revokeToken();
  const purifiers = await client.getPurifiers();
  assert.equal(purifiers.length, 1);
  assert.equal(coway.logins, 2);
});

test('a wrong password is an authentication error', async () => {
  const coway = createFakeCoway();
  const client = clientFor(coway, { password: 'wrong' });
  await assert.rejects(client.getPurifiers(), CowayAuthError);
  assert.equal(coway.logins, 0);
});

test('missing credentials never reach Coway', async () => {
  const coway = createFakeCoway();
  const client = clientFor(coway, { username: '' });
  await assert.rejects(client.getPurifiers(), CowayAuthError);
  assert.equal(coway.calls.length, 0);
});

test('the password change page fails, unless it is skipped', async () => {
  const coway = createFakeCoway({ passwordExpired: true });
  await assert.rejects(clientFor(coway).getPurifiers(), CowayPasswordExpiredError);

  const purifiers = await clientFor(coway, { skipPasswordChange: true }).getPurifiers();
  assert.equal(purifiers.length, 1);
});

test('a refused authorization code means a blocked account', async () => {
  const coway = createFakeCoway({ rateLimited: true });
  await assert.rejects(clientFor(coway).getPurifiers(), CowayRateLimitedError);
});

test('an unreadable purifier is reported offline without hiding the others', async () => {
  const coway = createFakeCoway();
  coway.offlineSerials.add('SERIAL1');
  const [purifier] = await clientFor(coway).getPurifiers();
  assert.equal(purifier.serial, 'SERIAL1');
  assert.equal(purifier.online, false);
  assert.ok(purifier.error);
});

test('sends a command to the control-status endpoint', async () => {
  const coway = createFakeCoway();
  const client = clientFor(coway);
  const [purifier] = await client.getPurifiers();
  await client.control(purifier, COMMAND_CODES.FAN_SPEED, 3);
  assert.deepEqual(coway.controls, [{ serial: 'SERIAL1', attributes: { '0003': '3' } }]);
});

test('a network failure is a CowayError of kind "network"', async () => {
  const client = new CowayClient({
    username: USERNAME,
    password: PASSWORD,
    fetch: async () => {
      throw new TypeError('fetch failed');
    },
  });
  await assert.rejects(client.getPurifiers(), (err) => err.kind === 'network');
});
