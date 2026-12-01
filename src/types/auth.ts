export const ORGANIZATION_ROLES = [
  'organization_admin',
  'field_coordinator',
  'lead_observer',
  'field_observer',
  'reporting_analyst',
  'read_only_reviewer',
] as const

export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number]

export type MembershipStatus = 'invited' | 'active' | 'suspended'

export interface OrganizationMembership {
  organizationDocId: string
  organizationId: string
  organizationName: string
  role: OrganizationRole
  status: MembershipStatus
}

export interface UserProfile {
  uid: string
  displayName: string
  email: string
  memberships: OrganizationMembership[]
  platformRole?: 'platform_super_admin'
}
