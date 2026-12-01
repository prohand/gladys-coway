import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { parsePurifier } from '../src/coway/parse.js';
import { COMMAND_CODES } from '../src/coway/constants.js';
import {
  buildAllStates,
  buildDiscoveredDevices,
  buildTransportEntries,
  commandFor,
  FEATURE,
  featureKeyOf,
} from '../src/devices/index.js';
import { defaultPurifier } from './helpers/fakeCoway.js';

function purifierFrom(raw = defaultPurifier()) {
  return parsePurifier({
    device: { ...raw.inventory, ...raw.device },
    control: { controlStatus: raw.status, netStatus: raw.netStatus },
    air: { IAQ: raw.iaq, prodStatus: { dustPollution: raw.dustPollution } },
    supplies: raw.supplies,
  });
}

test('a purifier is published with stable ids and complete features', async () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, [purifierFrom()]);
  assert.equal(device.external_id, 'ext:test-integration:purifier:SERIAL1');
  assert.equal(device.name, 'Living room');
  assert.equal(device.should_poll, false);

  const keys = device.features.map((f) => featureKeyOf(device.external_id, f.external_id));
  assert.deepEqual(keys, [
    FEATURE.POWER,
    FEATURE.MODE,
    FEATURE.FAN_SPEED,
    FEATURE.LIGHT,
    FEATURE.BUTTON_LOCK,
    FEATURE.TIMER,
    FEATURE.TIMER_REMAINING,
    FEATURE.SMART_SENSITIVITY,
    FEATURE.PM25,
    FEATURE.PM10,
    FEATURE.AQI,
    FEATURE.PRE_FILTER,
    FEATURE.MAX2_FILTER,
  ]);
  // Gladys stores these columns NOT NULL: every feature carries them.
  for (const feature of device.features) {
    assert.equal(typeof feature.name, 'string');
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
    assert.ok(Number.isFinite(feature.min), `${feature.name}: min`);
    assert.ok(Number.isFinite(feature.max), `${feature.name}: max`);
  }
  const mode = device.features.find((f) => f.external_id.endsWith(':mode'));
  assert.deepEqual(
    mode.supported_options.map((o) => o.value),
    ['manual', 'auto', 'night', 'eco'],
  );
  // The fake Gladys validates categories, types, units and fields like the core.
  await gladys.publishDiscoveredDevices([device]);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('the states are published in the Gladys format, unknown values skipped', async () => {
  const gladys = createFakeGladys();
  const states = buildAllStates(gladys, [purifierFrom()]);
  const byKey = Object.fromEntries(
    states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state ?? s.text]),
  );
  assert.deepEqual(byKey, {
    power: 1,
    mode: 'auto',
    'fan-speed': 2,
    light: 1,
    'button-lock': 0,
    timer: '0',
    'timer-remaining': 0,
    'smart-sensitivity': '2',
    pm25: 12,
    pm10: 20,
    aqi: 35,
    'pre-filter': 80,
    'max2-filter': 55,
  });
  await gladys.publishStates(states);
});

test('the transport badge follows the purifier connection', () => {
  const gladys = createFakeGladys();
  const online = purifierFrom();
  const offline = { ...purifierFrom(), serial: 'SERIAL2', online: false };
  assert.deepEqual(
    buildTransportEntries(gladys, [online, offline]).map((e) => e.transport),
    ['cloud', 'unreachable'],
  );
});

test('Gladys commands become Coway attributes', () => {
  const purifier = purifierFrom();
  assert.deepEqual(commandFor(purifier, FEATURE.POWER, 0), {
    code: COMMAND_CODES.POWER,
    value: 0,
    patch: { power: false },
  });
  assert.equal(commandFor(purifier, FEATURE.MODE, 'night').value, 2);
  assert.equal(commandFor(purifier, FEATURE.MODE, 'eco').value, 6);
  // Manual keeps the current speed.
  assert.deepEqual(commandFor(purifier, FEATURE.MODE, 'manual'), {
    code: COMMAND_CODES.FAN_SPEED,
    value: 2,
    patch: { mode: 'manual', fanSpeed: 2 },
  });
  assert.equal(commandFor(purifier, FEATURE.FAN_SPEED, 3).value, 3);
  assert.throws(() => commandFor(purifier, FEATURE.FAN_SPEED, 4));
  assert.equal(commandFor(purifier, FEATURE.TIMER, '240').value, 240);
  assert.throws(() => commandFor(purifier, FEATURE.TIMER, '30'));
  assert.equal(commandFor(purifier, FEATURE.SMART_SENSITIVITY, '1').value, 1);
  assert.equal(commandFor(purifier, FEATURE.BUTTON_LOCK, 1).value, 1);
  assert.throws(() => commandFor(purifier, FEATURE.PM25, 1), /cannot be controlled/);
});

test('the light uses the wire values of the model', () => {
  const basic = purifierFrom();
  assert.equal(commandFor(basic, FEATURE.LIGHT, 1).value, 2);
  assert.equal(commandFor(basic, FEATURE.LIGHT, 0).value, 0);

  const raw = defaultPurifier();
  raw.device.prodName = 'AIRMEGA 250S';
  raw.status['0007'] = '0';
  const multiMode = purifierFrom(raw);
  assert.equal(commandFor(multiMode, FEATURE.LIGHT, 1).value, 0);
  assert.equal(commandFor(multiMode, FEATURE.LIGHT, 0).value, 2);
  const light = buildAllStates(createFakeGladys(), [multiMode]).find((s) =>
    s.device_feature_external_id.endsWith(':light'),
  );
  assert.equal(light.state, 1, '0 means on for the 250S');
});
