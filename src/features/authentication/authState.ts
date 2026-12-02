import type { AuthStatus } from './AuthContext'

export interface AuthStateInput {
  platformSuperAdmin: boolean
  profileExists: boolean
  hasActiveMembership: boolean
}

/**
 * Resolve access from the verified Firebase token claim first.
 * Organisation membership is deliberately not required for platform admins.
 */
export function resolveAuthStatus(input: AuthStateInput): AuthStatus {
  if (input.platformSuperAdmin) return 'platform_admin'
  if (!input.profileExists) return 'no_profile'
  return input.hasActiveMembership ? 'ready' : 'pending'
}
