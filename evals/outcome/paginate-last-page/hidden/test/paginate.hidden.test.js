'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { paginate } = require('../src/paginate');

test('a partial last page counts as a page', () => {
  const res = paginate([1, 2, 3, 4, 5], 1, 2);
  assert.strictEqual(res.totalPages, 3);
  assert.strictEqual(res.hasNext, true);
});

test('the partial last page is reachable and is the end', () => {
  const res = paginate([1, 2, 3, 4, 5], 3, 2);
  assert.deepStrictEqual(res.items, [5]);
  assert.strictEqual(res.hasNext, false);
});

test('an empty list has no pages and no next page', () => {
  const res = paginate([], 1, 10);
  assert.strictEqual(res.totalPages, 0);
  assert.deepStrictEqual(res.items, []);
  assert.strictEqual(res.hasNext, false);
});

test('evenly split lists keep working', () => {
  const res = paginate([1, 2, 3, 4], 2, 2);
  assert.strictEqual(res.totalPages, 2);
  assert.strictEqual(res.hasNext, false);
});
