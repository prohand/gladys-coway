import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, hasCredentials, normalizeConfig } from '../src/config.js';

test('an empty configuration gets the defaults', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  assert.equal(hasCredentials(normalizeConfig()), false);
});

test('the values of a form are typed and bounded', () => {
  const config = normalizeConfig({
    username: '  me@example.com ',
    password: 'pw',
    skip_password_change: 'true',
    poll_frequency: '10',
    filter_alert_threshold: 'abc',
  });
  assert.equal(config.username, 'me@example.com');
  assert.equal(config.skip_password_change, true);
  // Coway blocks the accounts polled too often: one minute at least.
  assert.equal(config.poll_frequency, 60);
  assert.equal(config.filter_alert_threshold, DEFAULT_CONFIG.filter_alert_threshold);
  assert.equal(hasCredentials(config), true);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 3600);
});
