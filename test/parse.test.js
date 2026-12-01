import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  findFormAction,
  hasInvalidCredentialsMessage,
  hasMultiModeLight,
  modeName,
  pageTitle,
  parsePurifier,
  supportedModes,
} from '../src/coway/parse.js';

test('reads the action of a form by its id, HTML entities decoded', () => {
  const html = `<form id="other" action="/nope"></form>
    <form method="post" action="https://id.coway.com/a?x=1&amp;y=2" id='kc-form-login'>`;
  assert.equal(findFormAction(html, 'kc-form-login'), 'https://id.coway.com/a?x=1&y=2');
  assert.equal(findFormAction(html, 'missing'), undefined);
});

test('reads the page title and the wrong credentials message', () => {
  assert.equal(
    pageTitle('<head><title> Coway - Password change message </title>'),
    'Coway - Password change message',
  );
  assert.equal(
    hasInvalidCredentialsMessage(
      '<p class="member_error_msg">Your ID or password is incorrect.</p>',
    ),
    true,
  );
  assert.equal(hasInvalidCredentialsMessage('<p>Welcome</p>'), false);
});

test('maps the mode values', () => {
  assert.equal(modeName(1), 'auto');
  assert.equal(modeName(2), 'night');
  assert.equal(modeName(5), 'rapid');
  assert.equal(modeName(6), 'eco');
  assert.equal(modeName(0), 'manual');
});

test('offers the modes of the model, like the Home Assistant integration', () => {
  assert.deepEqual(supportedModes('AIRMEGA AP-1512HHS', 'auto'), ['auto', 'night', 'eco']);
  assert.deepEqual(supportedModes('AIRMEGA 250S', 'manual'), ['auto', 'night', 'rapid']);
  assert.deepEqual(supportedModes('AIRMEGA 400S', 'eco'), ['auto', 'night', 'eco']);
  assert.equal(hasMultiModeLight('AIRMEGA 250S'), true);
  assert.equal(hasMultiModeLight('AIRMEGA IconS'), true);
  assert.equal(hasMultiModeLight('AIRMEGA 400S'), false);
});

test('falls back on the air home filter list without supplies', () => {
  const purifier = parsePurifier({
    device: { barcode: 'B1', placeId: 7, prodName: 'AIRMEGA 400S' },
    control: { controlStatus: { '0001': '0', offTimer: '90' }, netStatus: 'offline' },
    air: {
      IAQ: { dustpm25: '3', vocs: '120', co2: '650' },
      prodStatus: { dustPollution: '3' },
      filterList: [
        { filterName: '프리필터', filterPer: 40 },
        { filterName: 'MAX2', filterPer: 9 },
        { filterName: 'Odor filter', filterPer: 70 },
      ],
    },
  });
  assert.equal(purifier.serial, 'B1');
  assert.equal(purifier.placeId, '7');
  assert.equal(purifier.name, 'AIRMEGA 400S', 'no nickname: the model names it');
  assert.equal(purifier.online, false);
  assert.equal(purifier.power, false);
  assert.equal(purifier.mode, null, 'no mode reported');
  assert.equal(purifier.timerRemaining, 90);
  assert.equal(purifier.co2, 650);
  assert.equal(purifier.voc, 120);
  assert.equal(purifier.grade, 'unhealthy');
  assert.deepEqual(purifier.filters, { pre: 40, max2: 9, odor: 70 });
});
