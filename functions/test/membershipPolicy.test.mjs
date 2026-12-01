import assert from 'node:assert/strict';
import test from 'node:test';
import { nextActiveUserCount } from '../lib/membershipPolicy.js';

test('increments a valid stored membership counter', () => {
  assert.equal(nextActiveUserCount(2, 2, 5), 3);
});

test('backfills a missing counter from the observed active membership count', () => {
  assert.equal(nextActiveUserCount(undefined, 3, 5), 4);
});

test('allows an unlimited licence while maintaining its counter', () => {
  assert.equal(nextActiveUserCount(12, 12, null), 13);
});

test('rejects malformed stored counters instead of bypassing the licence cap', () => {
  assert.throws(() => nextActiveUserCount('2', 2, 5), /Stored active user count is invalid/);
});

test('rejects invalid observed counts during legacy counter backfill', () => {
  assert.throws(() => nextActiveUserCount(undefined, -1, 5), /Observed active user count is invalid/);
});

test('rejects invalid licence limits', () => {
  assert.throws(() => nextActiveUserCount(1, 1, 0), /Licence maximum user count is invalid/);
});
