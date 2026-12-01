import test from 'node:test'
import assert from 'node:assert/strict'
import { hasPlatformSuperAdminClaim } from '../lib/platformPolicy.js'

test('accepts an exact true platform administrator claim', () => {
  assert.equal(hasPlatformSuperAdminClaim({ platformSuperAdmin: true }), true)
})

test('rejects a missing platform administrator claim', () => {
  assert.equal(hasPlatformSuperAdminClaim({}), false)
})

test('rejects truthy strings and numbers as platform administrator claims', () => {
  assert.equal(hasPlatformSuperAdminClaim({ platformSuperAdmin: 'true' }), false)
  assert.equal(hasPlatformSuperAdminClaim({ platformSuperAdmin: 1 }), false)
})

test('rejects null or absent token claims', () => {
  assert.equal(hasPlatformSuperAdminClaim(null), false)
  assert.equal(hasPlatformSuperAdminClaim(undefined), false)
})
