import { describe, expect, it } from 'vitest'
import { resolveAuthStatus } from './authState'

describe('authentication access state', () => {
  it('admits a platform administrator without an organisation profile', () => {
    expect(resolveAuthStatus({
      platformSuperAdmin: true,
      profileExists: false,
      hasActiveMembership: false,
    })).toBe('platform_admin')
  })

  it('admits a platform administrator without an organisation membership', () => {
    expect(resolveAuthStatus({
      platformSuperAdmin: true,
      profileExists: true,
      hasActiveMembership: false,
    })).toBe('platform_admin')
  })

  it('requires a profile for ordinary users', () => {
    expect(resolveAuthStatus({
      platformSuperAdmin: false,
      profileExists: false,
      hasActiveMembership: false,
    })).toBe('no_profile')
  })

  it('admits ordinary users with active membership', () => {
    expect(resolveAuthStatus({
      platformSuperAdmin: false,
      profileExists: true,
      hasActiveMembership: true,
    })).toBe('ready')
  })

  it('keeps ordinary users without active membership pending', () => {
    expect(resolveAuthStatus({
      platformSuperAdmin: false,
      profileExists: true,
      hasActiveMembership: false,
    })).toBe('pending')
  })
})
