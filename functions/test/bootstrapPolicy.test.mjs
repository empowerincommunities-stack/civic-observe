import assert from 'node:assert/strict';
import test from 'node:test';
import { getBootstrapLockAction } from '../lib/bootstrapPolicy.js';

test('allows the first nominated administrator to create the lock', () => {
  assert.equal(getBootstrapLockAction(null, 'admin-uid'), 'create');
});

test('allows the same administrator to resume an interrupted provisioning attempt', () => {
  assert.equal(
    getBootstrapLockAction({ uid: 'admin-uid', status: 'provisioning' }, 'admin-uid'),
    'resume',
  );
});

test('allows safe recovery of a legacy in-progress lock without a status', () => {
  assert.equal(
    getBootstrapLockAction({ uid: 'admin-uid' }, 'admin-uid'),
    'resume',
  );
});

test('rejects a different account after the bootstrap lock is reserved', () => {
  assert.throws(
    () => getBootstrapLockAction({ uid: 'admin-uid', status: 'provisioning' }, 'other-uid'),
    /another account/,
  );
});

test('rejects repeat activation after successful completion, including the same account', () => {
  assert.throws(
    () => getBootstrapLockAction({ uid: 'admin-uid', status: 'completed' }, 'admin-uid'),
    /already been completed/,
  );
});

test('rejects malformed or unknown lock states', () => {
  assert.throws(
    () => getBootstrapLockAction({ uid: 'admin-uid', status: 'unknown' }, 'admin-uid'),
    /unsupported state/,
  );
});

test('requires an administrator UID', () => {
  assert.throws(() => getBootstrapLockAction(null, ''), /UID is required/);
});

test('allows the nominated administrator to repair a missing claim after database completion', () => {
  assert.equal(
    getBootstrapLockAction({ uid: 'admin-uid', status: 'completed' }, 'admin-uid', false),
    'repair-claim',
  );
});

test('does not allow another account to repair a completed bootstrap claim', () => {
  assert.throws(
    () => getBootstrapLockAction({ uid: 'admin-uid', status: 'completed' }, 'other-uid', false),
    /another account/,
  );
});
