import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  FieldValue,
  Timestamp,
  getFirestore,
} from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';

initializeApp();

const REGION = 'africa-south1';
const db = getFirestore();

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime())
      && date.toISOString().slice(0, 10) === value;
  }, 'Invalid calendar date');

const optionalText = z.string().trim().min(1).optional();

const registrationSchema = z.object({
  organization: z.object({
    name: z.string().trim().min(1).max(200),
    shortName: z.string().trim().min(1).max(80),
    code: z.string().trim().min(2).max(12)
      .regex(/^[A-Z0-9]+$/),
    type: z.enum([
      'civil_society',
      'government_national',
      'government_county',
      'research_institution',
      'development_partner',
      'other',
    ]),
    countryCode: z.string().length(2).default('KE'),
    email: z.string().trim().email(),
    administratorEmail: z.string().trim().email(),
    phone: optionalText,
    website: z.union([z.string().url(), z.literal('')]).optional(),
    address: optionalText,
  }).strict(),

  license: z.object({
    type: z.enum(['institutional', 'government', 'pilot']),
    reference: optionalText,
    startsOn: dateSchema,
    endsOn: dateSchema,
    maximumUsers: z.number().int().positive().nullable(),
    supportLevel: z.enum(['standard', 'priority', 'dedicated']),
    notes: optionalText,
  }).strict(),
}).strict().refine(
  (value) => value.license.endsOn >= value.license.startsOn,
  {
    message: 'Licence end date must not be before its start date.',
    path: ['license', 'endsOn'],
  },
);

function nextReadableId(prefix: string, value: number): string {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new HttpsError('internal', 'Invalid platform ID counter.');
  }

  return `${prefix}-${String(value).padStart(6, '0')}`;
}

function cleanUndefined(
  value: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  );
}

/**
 * Creates a licensed organisation and its initial administrator.
 * Only a trusted platform super administrator may call this function.
 */
export const createOrganization = onCall(
  { region: REGION },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'Sign in before registering an organisation.',
      );
    }

    if (request.auth.token.platformSuperAdmin !== true) {
      throw new HttpsError(
        'permission-denied',
        'Only an authorised platform administrator can register organisations.',
      );
    }

    const parsed = registrationSchema.safeParse(request.data);

    if (!parsed.success) {
      throw new HttpsError(
        'invalid-argument',
        'The organisation or licence information is invalid.',
        parsed.error.flatten(),
      );
    }

    const input = parsed.data;
    const today = new Date().toISOString().slice(0, 10);

    if (input.license.endsOn < today) {
      throw new HttpsError(
        'invalid-argument',
        'The licence end date cannot be in the past.',
      );
    }

    let administrator;

    try {
      administrator = await getAuth().getUserByEmail(
        input.organization.administratorEmail,
      );
    } catch {
      throw new HttpsError(
        'not-found',
        'The initial administrator must already have a Firebase account.',
      );
    }

    if (administrator.disabled) {
      throw new HttpsError(
        'failed-precondition',
        'The initial administrator account is disabled.',
      );
    }

    const organizationRef = db.collection('organizations').doc();
    const licenseRef = organizationRef.collection('licences').doc();
    const auditRef = organizationRef.collection('auditLogs').doc();
    const userRef = db.collection('users').doc(administrator.uid);

    const codeRef = db.collection('platformOrganizationCodes')
      .doc(input.organization.code);

    const organizationCounterRef = db.collection('platformCounters')
      .doc('organizations');

    const licenseCounterRef = db.collection('platformCounters')
      .doc('licenses');

    const licenseStatus =
      input.license.startsOn > today ? 'pending' : 'active';

    const organizationStatus =
      licenseStatus === 'active' ? 'active' : 'pending';

    const startsAt = Timestamp.fromDate(
      new Date(`${input.license.startsOn}T00:00:00.000Z`),
    );

    const endsAt = Timestamp.fromDate(
      new Date(`${input.license.endsOn}T23:59:59.999Z`),
    );

    try {
      const result = await db.runTransaction(async (transaction) => {
        const [
          organizationCounter,
          licenseCounter,
          codeReservation,
          userSnapshot,
        ] = await Promise.all([
          transaction.get(organizationCounterRef),
          transaction.get(licenseCounterRef),
          transaction.get(codeRef),
          transaction.get(userRef),
        ]);

        if (codeReservation.exists) {
          throw new HttpsError(
            'already-exists',
            'This organisation code is already registered.',
          );
        }

        const currentOrganizationCount = organizationCounter.exists
          ? Number(organizationCounter.get('current'))
          : 0;

        const currentLicenseCount = licenseCounter.exists
          ? Number(licenseCounter.get('current'))
          : 0;

        if (
          !Number.isSafeInteger(currentOrganizationCount)
          || currentOrganizationCount < 0
          || !Number.isSafeInteger(currentLicenseCount)
          || currentLicenseCount < 0
        ) {
          throw new HttpsError(
            'internal',
            'Platform ID counters require administrator review.',
          );
        }

        const organizationId = nextReadableId(
          'ORG',
          currentOrganizationCount + 1,
        );

        const licenseId = nextReadableId(
          'LIC',
          currentLicenseCount + 1,
        );

        const now = FieldValue.serverTimestamp();

        const organizationFields = cleanUndefined(
          input.organization as unknown as Record<string, unknown>,
        );

        const licenseFields = cleanUndefined(
          input.license as unknown as Record<string, unknown>,
        );

        const membershipSummary = {
          organizationDocId: organizationRef.id,
          organizationId,
          organizationName: input.organization.name,
          role: 'organization_admin',
          status: 'active',
        };

        transaction.set(organizationCounterRef, {
          current: currentOrganizationCount + 1,
          updatedAt: now,
        });

        transaction.set(licenseCounterRef, {
          current: currentLicenseCount + 1,
          updatedAt: now,
        });

        transaction.create(codeRef, {
          organizationDocId: organizationRef.id,
          organizationId,
          code: input.organization.code,
          createdAt: now,
        });

        transaction.create(organizationRef, {
          ...organizationFields,
          organizationId,
          code: input.organization.code,
          status: organizationStatus,
          licenseStatus,
          licenseStartsAt: startsAt,
          licenseEndsAt: endsAt,
          activeLicenseDocId: licenseRef.id,
          createdByUid: request.auth!.uid,
          createdAt: now,
          updatedAt: now,
        });

        transaction.create(licenseRef, {
          ...licenseFields,
          organizationId,
          organizationDocId: organizationRef.id,
          licenseId,
          status: licenseStatus,
          startsAt,
          endsAt,
          createdAt: now,
          updatedAt: now,
        });

        transaction.create(
          organizationRef.collection('memberships')
            .doc(administrator.uid),
          {
            uid: administrator.uid,
            email: administrator.email ?? input.organization.administratorEmail,
            organizationDocId: organizationRef.id,
            organizationId,
            role: 'organization_admin',
            status: 'active',
            createdAt: now,
            updatedAt: now,
          },
        );

        const profileData: Record<string, unknown> = {
          uid: administrator.uid,
          displayName: administrator.displayName ?? '',
          email: administrator.email ?? input.organization.administratorEmail,
          memberships: FieldValue.arrayUnion(membershipSummary),
          updatedAt: now,
        };

        if (!userSnapshot.exists) {
          profileData.createdAt = now;
        }

        transaction.set(userRef, profileData, { merge: true });

        transaction.create(auditRef, {
          actorUid: request.auth!.uid,
          action: 'organization.created',
          entityType: 'organization',
          entityId: organizationId,
          organizationDocId: organizationRef.id,
          summary: 'Organisation and initial licence registered.',
          createdAt: now,
        });

        return {
          organizationId,
          organizationDocId: organizationRef.id,
          licenseId,
          licenseDocId: licenseRef.id,
          administratorUid: administrator.uid,
          organizationStatus,
          licenseStatus,
        };
      });

      return {
        success: true,
        ...result,
      };
    } catch (error) {
      if (error instanceof HttpsError) {
        throw error;
      }

      throw new HttpsError(
        'internal',
        'Organisation registration could not be completed.',
      );
    }
  },
);

/**
 * Authenticated backend connectivity check.
 */
export const backendHealthCheck = onCall(
  { region: REGION },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'Sign in before accessing CIVIC OBSERVE services.',
      );
    }

    return {
      service: 'CIVIC OBSERVE',
      status: 'operational',
      authenticated: true,
      checkedAt: new Date().toISOString(),
    };
  },
);
