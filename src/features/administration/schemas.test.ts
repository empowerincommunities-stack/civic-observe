import { describe, expect, it } from 'vitest'
import {
  createAssignmentSchema,
  createForumSchema,
  createLicenseSchema,
  createObserverSchema,
  createOrganizationSchema,
  IDENTIFIER_PATTERNS,
} from './schemas'

describe('CIVIC OBSERVE administration schemas', () => {
  it('accepts an organisation registration', () => {
    const result = createOrganizationSchema.safeParse({
      name: 'Institute of Public Finance',
      shortName: 'IPF',
      code: 'IPF',
      type: 'civil_society',
      countryCode: 'KE',
      email: 'info@example.org',
      administratorEmail: 'admin@example.org',
    })

    expect(result.success).toBe(true)
  })

  it('rejects an invalid organisation code', () => {
    const result = createOrganizationSchema.safeParse({
      name: 'Example Organisation',
      shortName: 'Example',
      code: 'ipf-01',
      type: 'civil_society',
      email: 'info@example.org',
      administratorEmail: 'admin@example.org',
    })

    expect(result.success).toBe(false)
  })

  it('rejects a licence ending before it starts', () => {
    const result = createLicenseSchema.safeParse({
      organizationId: 'ORG-000001',
      type: 'institutional',
      startsOn: '2026-12-01',
      endsOn: '2026-01-01',
      maximumUsers: 100,
      supportLevel: 'standard',
    })

    expect(result.success).toBe(false)
  })

  it('accepts an observer profile', () => {
    const result = createObserverSchema.safeParse({
      organizationId: 'ORG-000001',
      userUid: 'firebase-user-123',
      fullName: 'Sample Observer',
      email: 'observer@example.org',
    })

    expect(result.success).toBe(true)
  })

  it('accepts a correctly structured forum', () => {
    const result = createForumSchema.safeParse({
      organizationId: 'ORG-000001',
      title: 'County Budget Public Participation',
      category: 'county_budget',
      countryCode: 'KE',
      countyId: 'mombasa',
      countyName: 'Mombasa',
      constituencyId: 'nyali',
      constituencyName: 'Nyali',
      wardId: 'frere-town',
      wardName: 'Frere Town',
      venue: 'Example public hall',
      scheduledDate: '2026-12-10',
      expectedStartTime: '09:00',
      leadObserverId: 'OBS-IPF-000124',
    })

    expect(result.success).toBe(true)
  })

  it('rejects an end time earlier than the start time', () => {
    const result = createForumSchema.safeParse({
      organizationId: 'ORG-000001',
      title: 'Budget Forum',
      category: 'county_budget',
      countyId: 'mombasa',
      countyName: 'Mombasa',
      constituencyId: 'nyali',
      constituencyName: 'Nyali',
      wardId: 'frere-town',
      wardName: 'Frere Town',
      venue: 'Example hall',
      scheduledDate: '2026-12-10',
      expectedStartTime: '14:00',
      expectedEndTime: '10:00',
      leadObserverId: 'OBS-IPF-000124',
    })

    expect(result.success).toBe(false)
  })

  it('accepts a forum observer assignment', () => {
    const result = createAssignmentSchema.safeParse({
      organizationId: 'ORG-000001',
      forumId: 'FOR-IPF-2026-000087',
      observerId: 'OBS-IPF-000124',
      role: 'lead_observer',
      assignedByUid: 'admin-user-123',
    })

    expect(result.success).toBe(true)
  })

  it('recognises the proposed human-readable identifier formats', () => {
    expect(IDENTIFIER_PATTERNS.organization.test('ORG-000001')).toBe(true)
    expect(IDENTIFIER_PATTERNS.observer.test('OBS-IPF-000124')).toBe(true)
    expect(IDENTIFIER_PATTERNS.forum.test('FOR-IPF-2026-000087')).toBe(true)
    expect(IDENTIFIER_PATTERNS.assignment.test('ASN-IPF-2026-000032')).toBe(true)
  })
})
