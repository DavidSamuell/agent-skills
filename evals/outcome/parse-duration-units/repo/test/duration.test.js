'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseDuration } = require('../src/duration');

test('seconds and minutes', () => {
  assert.strictEqual(parseDuration('90s'), 90000);
  assert.strictEqual(parseDuration('5m'), 300000);
});

test('rejects garbage', () => {
  assert.throws(() => parseDuration('soon'));
});
