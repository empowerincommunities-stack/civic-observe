export interface PlatformTokenClaims {
  platformSuperAdmin?: unknown
}

/**
 * Platform privileges must come from an exact boolean custom claim.
 * Values supplied by clients or truthy strings are never accepted.
 */
export function hasPlatformSuperAdminClaim(
  claims: PlatformTokenClaims | null | undefined,
): boolean {
  return claims?.platformSuperAdmin === true
}
