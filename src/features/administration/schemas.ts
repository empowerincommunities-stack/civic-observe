import { z } from 'zod'

/**
 * CIVIC OBSERVE
 * Institutional administration domain
 *
 * Human-readable identifiers are assigned by trusted backend services.
 * They are deliberately excluded from browser create-input schemas.
 */

export const ORGANIZATION_TYPES = [
  'civil_society',
  'government_national',
  'government_county',
  'research_institution',
  'development_partner',
  'other',
] as const

export const ORGANIZATION_STATUSES = [
  'pending',
  'active',
  'suspended',
  'archived',
] as const

export const LICENSE_STATUSES = [
  'draft',
  'pending',
  'active',
  'expired',
  'suspended',
  'terminated',
] as const

export const LICENSE_TYPES = [
  'institutional',
  'government',
  'pilot',
] as const

export const OBSERVER_STATUSES = [
  'pending',
  'active',
  'suspended',
  'inactive',
] as const

export const FORUM_STATUSES = [
  'draft',
  'scheduled',
  'underway',
  'completed',
  'cancelled',
  'not_held',
] as const

export const FORUM_CATEGORIES = [
  'county_budget',
  'national_budget',
  'cidp',
  'annual_development_plan',
  'legislation',
  'policy',
  'development_project',
  'sector_consultation',
  'other',
] as const

export const ASSIGNMENT_ROLES = [
  'lead_observer',
  'ward_observer',
  'records_observer',
  'field_observer',
] as const

const requiredText = z.string().trim().min(1)
const optionalText = z.string().trim().optional()

const emailSchema = z.string().trim().email()
const dateSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}$/,
  'Use YYYY-MM-DD format',
)
const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  'Use 24-hour HH:mm format',
)

/* ORGANISATION */

export const createOrganizationSchema = z.object({
  name: requiredText.max(200),
  shortName: requiredText.max(80),
  code: z.string()
    .trim()
    .min(2)
    .max(12)
    .regex(/^[A-Z0-9]+$/, 'Use uppercase letters and numbers only'),
  type: z.enum(ORGANIZATION_TYPES),
  countryCode: z.string().length(2).default('KE'),
  email: emailSchema,
  phone: optionalText,
  website: z.union([z.string().url(), z.literal('')]).optional(),
  address: optionalText,
  administratorEmail: emailSchema,
})

export const organizationSchema = createOrganizationSchema.extend({
  organizationId: requiredText,
  status: z.enum(ORGANIZATION_STATUSES),
  createdAt: requiredText,
  updatedAt: requiredText,
})

/* INSTITUTIONAL LICENCE */

export const createLicenseSchema = z.object({
  organizationId: requiredText,
  type: z.enum(LICENSE_TYPES),
  reference: optionalText,
  startsOn: dateSchema,
  endsOn: dateSchema,
  maximumUsers: z.number().int().positive().nullable(),
  supportLevel: z.enum(['standard', 'priority', 'dedicated']),
  notes: optionalText,
}).refine(
  (value) => value.endsOn >= value.startsOn,
  {
    message: 'Licence end date must not be before its start date',
    path: ['endsOn'],
  },
)

export const licenseSchema = createLicenseSchema.extend({
  licenseId: requiredText,
  status: z.enum(LICENSE_STATUSES),
  createdAt: requiredText,
  updatedAt: requiredText,
})

/* OBSERVER PROFILE */

export const createObserverSchema = z.object({
  organizationId: requiredText,
  userUid: requiredText,
  fullName: requiredText.max(160),
  email: emailSchema,
  phone: optionalText,
  status: z.enum(OBSERVER_STATUSES).default('pending'),
  qualifications: z.array(z.string().trim().min(1)).default([]),
})

export const observerSchema = createObserverSchema.extend({
  observerId: requiredText,
  createdAt: requiredText,
  updatedAt: requiredText,
})

/* FORUM */

export const createForumSchema = z.object({
  organizationId: requiredText,
  title: requiredText.max(250),
  category: z.enum(FORUM_CATEGORIES),
  countryCode: z.string().length(2).default('KE'),

  countyId: requiredText,
  countyName: requiredText,

  constituencyId: requiredText,
  constituencyName: requiredText,

  wardId: requiredText,
  wardName: requiredText,

  venue: requiredText.max(300),
  scheduledDate: dateSchema,
  expectedStartTime: timeSchema,
  expectedEndTime: timeSchema.optional(),

  leadObserverId: requiredText,
  description: optionalText,
  agendaDocumentId: optionalText,
}).refine(
  (value) =>
    !value.expectedEndTime ||
    value.expectedEndTime > value.expectedStartTime,
  {
    message: 'Expected end time must be later than start time',
    path: ['expectedEndTime'],
  },
)

export const forumSchema = createForumSchema.extend({
  forumId: requiredText,
  status: z.enum(FORUM_STATUSES),
  createdAt: requiredText,
  updatedAt: requiredText,
})

/* OBSERVER ASSIGNMENT */

export const createAssignmentSchema = z.object({
  organizationId: requiredText,
  forumId: requiredText,
  observerId: requiredText,
  role: z.enum(ASSIGNMENT_ROLES),
  assignedByUid: requiredText,
  instructions: optionalText,
})

export const assignmentSchema = createAssignmentSchema.extend({
  assignmentId: requiredText,
  status: z.enum(['assigned', 'accepted', 'declined', 'completed']),
  assignedAt: requiredText,
  updatedAt: requiredText,
})

/* COMMON IDENTIFIER FORMATS */

export const IDENTIFIER_PATTERNS = {
  organization: /^ORG-\d{6}$/,
  observer: /^OBS-[A-Z0-9]{2,12}-\d{6}$/,
  forum: /^FOR-[A-Z0-9]{2,12}-\d{4}-\d{6}$/,
  assignment: /^ASN-[A-Z0-9]{2,12}-\d{4}-\d{6}$/,
} as const
