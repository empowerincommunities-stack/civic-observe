/**
 * Platform privileges must come from an exact boolean custom claim.
 * Values supplied by clients or truthy strings are never accepted.
 */
export function hasPlatformSuperAdminClaim(claims: unknown): boolean {
  if (typeof claims !== 'object' || claims === null) return false
  return 'platformSuperAdmin' in claims
    && claims.platformSuperAdmin === true
}
