'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { paginate } = require('../src/paginate');

test('first page of an evenly split list', () => {
  const res = paginate([1, 2, 3, 4], 1, 2);
  assert.deepStrictEqual(res.items, [1, 2]);
  assert.strictEqual(res.totalPages, 2);
  assert.strictEqual(res.hasNext, true);
});
