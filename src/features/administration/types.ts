import type {
  createAssignmentSchema,
  createForumSchema,
  createLicenseSchema,
  createObserverSchema,
  createOrganizationSchema,
  assignmentSchema,
  forumSchema,
  licenseSchema,
  observerSchema,
  organizationSchema,
} from './schemas'

import type { z } from 'zod'

export type CreateOrganizationInput =
  z.infer<typeof createOrganizationSchema>

export type OrganizationRecord =
  z.infer<typeof organizationSchema>

export type CreateLicenseInput =
  z.infer<typeof createLicenseSchema>

export type LicenseRecord =
  z.infer<typeof licenseSchema>

export type CreateObserverInput =
  z.infer<typeof createObserverSchema>

export type ObserverRecord =
  z.infer<typeof observerSchema>

export type CreateForumInput =
  z.infer<typeof createForumSchema>

export type ForumRecord =
  z.infer<typeof forumSchema>

export type CreateAssignmentInput =
  z.infer<typeof createAssignmentSchema>

export type AssignmentRecord =
  z.infer<typeof assignmentSchema>
