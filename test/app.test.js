// -----------------------------------------------------------------------------
// The whole integration against the SDK's fake Gladys and the fake Coway
// cloud (test/helpers/fakeCoway.js): connection, discovery, states, commands,
// scene triggers, scene actions, manifest action and dashboard widget.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { CowayClient } from '../src/coway/client.js';
import { PURIFIER_WIDGET } from '../src/widgets.js';
import { createFakeCoway, PASSWORD, USERNAME } from './helpers/fakeCoway.js';

const DEVICE = 'ext:test-integration:purifier:SERIAL1';
const feature = (key) => `${DEVICE}:${key}`;

async function start({ config = { username: USERNAME, password: PASSWORD }, coway } = {}) {
  const cloud = coway ?? createFakeCoway();
  const gladys = createFakeGladys({ config });
  const service = registerHandlers(gladys, {
    createClient: (options) => new CowayClient({ ...options, fetch: cloud.fetch }),
  });
  await gladys.connect();
  return { gladys, service, coway: cloud };
}

const createdDevice = (gladys) => gladys.fake.discoveredDevices[0];

test('without credentials, asks for them and calls nobody', async (t) => {
  const { gladys, coway } = await start({ config: {} });
  t.after(() => gladys.disconnect());
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /mot de passe/);
  assert.equal(coway.calls.length, 0);
  const ack = await gladys.fake.action('test_connection');
  assert.match(ack.data.message.en, /e-mail and password/);
});

test('on connection, publishes the purifiers, their states and transport', async (t) => {
  const { gladys } = await start();
  t.after(() => gladys.disconnect());

  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => d.external_id),
    [DEVICE],
  );
  assert.equal(gladys.fake.lastState(feature('power')), 1);
  assert.equal(gladys.fake.lastState(feature('pm25')), 12);
  assert.equal(gladys.fake.lastState(feature('max2-filter')), 55);
  assert.deepEqual(gladys.fake.transports.at(-1), {
    device_external_id: DEVICE,
    transport: 'cloud',
  });
  assert.ok(gladys.fake.widgetRefreshes.includes(PURIFIER_WIDGET));
});

test('a wrong password is reported in the Configuration screen', async (t) => {
  const { gladys } = await start({ config: { username: USERNAME, password: 'wrong' } });
  t.after(() => gladys.disconnect());
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /refused the e-mail or the password/);
  const ack = await gladys.fake.action('test_connection');
  assert.match(ack.data.message.de, /abgelehnt/);
});

test('the test_connection action counts the purifiers', async (t) => {
  const { gladys } = await start();
  t.after(() => gladys.disconnect());
  const ack = await gladys.fake.action('test_connection');
  assert.equal(ack.success, true);
  assert.match(ack.data.message.fr, /1 purificateur/);
});

test('a scan publishes the discovered purifiers', async (t) => {
  const { gladys } = await start();
  t.after(() => gladys.disconnect());
  await gladys.fake.scanRequest();
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('Gladys commands reach the purifier and update the state at once', async (t) => {
  const { gladys, coway } = await start();
  t.after(() => gladys.disconnect());
  const device = createdDevice(gladys);
  const byKey = (key) => device.features.find((f) => f.external_id === feature(key));

  assert.deepEqual(await gladys.fake.setValue(device, byKey('power'), 0), { success: true });
  assert.equal(gladys.fake.lastState(feature('power')), 0);

  await gladys.fake.setValue(device, byKey('fan-speed'), 3);
  assert.equal(gladys.fake.lastState(feature('fan-speed')), 3);
  assert.equal(gladys.fake.lastState(feature('mode')), 'manual');

  await gladys.fake.setValue(device, byKey('mode'), 'night');
  await gladys.fake.setValue(device, byKey('timer'), '120');

  assert.deepEqual(
    coway.controls.map((c) => c.attributes),
    [{ '0001': '0' }, { '0003': '3' }, { '0002': '2' }, { '0008': '120' }],
  );

  const refused = await gladys.fake.setValue(device, byKey('pm25'), 3);
  assert.equal(refused.success, false);
});

test('the transitions fire the scene triggers, once each', async (t) => {
  const { gladys, service, coway } = await start();
  t.after(() => gladys.disconnect());
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first reading only sets the reference');

  const [purifier] = coway.purifiers;
  purifier.dustPollution = '3';
  purifier.iaq.dustpm25 = '80';
  purifier.supplies[1].filterRemain = 10;
  await service.refresh();
  await service.refresh(); // same values: no new event

  assert.deepEqual(gladys.fake.sceneEvents, [
    {
      key: 'air_quality_changed',
      data: {
        device: DEVICE,
        device_name: 'Living room',
        grade: 'unhealthy',
        previous_grade: 'good',
        pm25: 80,
        pm10: 20,
      },
    },
    {
      key: 'filter_replacement_due',
      data: { device: DEVICE, device_name: 'Living room', filter: 'max2_filter', remaining: 10 },
    },
  ]);

  coway.offlineSerials.add('SERIAL1');
  await service.refresh();
  assert.deepEqual(gladys.fake.sceneEvents.at(-1), {
    key: 'purifier_connection_changed',
    data: { device: DEVICE, device_name: 'Living room', status: 'offline' },
  });
  assert.deepEqual(gladys.fake.transports.at(-1), {
    device_external_id: DEVICE,
    transport: 'unreachable',
  });
});

test('the scene actions read and drive the purifiers', async (t) => {
  const { gladys, coway } = await start();
  t.after(() => gladys.disconnect());

  let ack = await gladys.fake.sceneAction('refresh_purifiers');
  assert.deepEqual(ack.data.outputs, { purifiers: 1, online: 1 });

  ack = await gladys.fake.sceneAction('get_air_quality', { device: DEVICE });
  assert.deepEqual(ack.data.outputs, { grade: 'good', pm25: 12, pm10: 20, aqi: 35, online: true });

  ack = await gladys.fake.sceneAction('get_filter_status', { device: DEVICE });
  assert.deepEqual(ack.data.outputs, { pre_filter: 80, max2_filter: 55, lowest: 55 });

  // A mode on a purifier that is off turns it on first.
  coway.purifiers[0].status['0001'] = '0';
  await gladys.fake.sceneAction('refresh_purifiers');
  ack = await gladys.fake.sceneAction('set_mode', { device: DEVICE, mode: 'night' });
  assert.deepEqual(ack.data.outputs, { mode: 'night' });
  ack = await gladys.fake.sceneAction('set_off_timer', { device: DEVICE, minutes: '60' });
  assert.deepEqual(ack.data.outputs, { minutes: 60 });
  assert.deepEqual(
    coway.controls.map((c) => c.attributes),
    [{ '0001': '1' }, { '0002': '2' }, { '0008': '60' }],
  );

  ack = await gladys.fake.sceneAction('get_air_quality', { device: 'ext:unknown' });
  assert.equal(ack.success, false);
});

test('the widget shows the purifier and its buttons work', async (t) => {
  const { gladys, coway } = await start();
  t.after(() => gladys.disconnect());

  for (const language of ['en', 'fr', 'de', 'es']) {
    const ack = await gladys.fake.widgetGet(PURIFIER_WIDGET, { settings: {}, language });
    // [] = rendered exactly as sent: nothing dropped or trimmed by the core.
    assert.deepEqual(validateWidgetContent(ack.data.content), []);
  }
  const { content } = (
    await gladys.fake.widgetGet(PURIFIER_WIDGET, { settings: { device: DEVICE } })
  ).data;
  const featureIds = new Set(createdDevice(gladys).features.map((f) => f.external_id));
  for (const tile of content.components.filter((c) => c.device_feature)) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }

  const night = content.components.find((c) => c.action?.key === 'mode_night');
  const ack = await gladys.fake.widgetAction(
    PURIFIER_WIDGET,
    night.action.key,
    night.action.params,
  );
  assert.equal(ack.success, true);
  assert.deepEqual(coway.controls.at(-1).attributes, { '0002': '2' });
  assert.equal(content.components.filter((c) => c.type === 'value').length, 3);
});

test('the widget explains an empty account', async (t) => {
  const { gladys } = await start({ config: {} });
  t.after(() => gladys.disconnect());
  const ack = await gladys.fake.widgetGet(PURIFIER_WIDGET, { settings: {} });
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  assert.equal(ack.data.content.components[0].type, 'text');
});

test('a new configuration restarts with the new account', async (t) => {
  const { gladys, coway } = await start({ config: {} });
  t.after(() => gladys.disconnect());
  await gladys.fake.configUpdated({ username: USERNAME, password: PASSWORD, poll_frequency: 300 });
  assert.equal(coway.logins, 1);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});
