'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseDuration } = require('../src/duration');

test('existing units still work', () => {
  assert.strictEqual(parseDuration('90s'), 90000);
  assert.strictEqual(parseDuration(' 5m '), 300000);
});

test('milliseconds, hours and days', () => {
  assert.strictEqual(parseDuration('250ms'), 250);
  assert.strictEqual(parseDuration('2h'), 7200000);
  assert.strictEqual(parseDuration('1d'), 86400000);
});

test('compound durations add up', () => {
  assert.strictEqual(parseDuration('1h30m'), 5400000);
  assert.strictEqual(parseDuration('2m5s'), 125000);
});

test('still rejects garbage', () => {
  for (const bad of ['', 'soon', '5', 'm5', '5x', '1h-30m']) {
    assert.throws(() => parseDuration(bad), undefined, bad);
  }
});
