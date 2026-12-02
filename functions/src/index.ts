import { timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  FieldValue,
  Timestamp,
  getFirestore,
} from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { getBootstrapLockAction } from './bootstrapPolicy.js';
import { nextActiveUserCount } from './membershipPolicy.js';
import { hasPlatformSuperAdminClaim } from './platformPolicy.js';

initializeApp();

const REGION = 'africa-south1';
const db = getFirestore();
const platformBootstrapToken = defineSecret('PLATFORM_ADMIN_BOOTSTRAP_TOKEN');
const platformBootstrapEmail = defineString('PLATFORM_ADMIN_BOOTSTRAP_EMAIL');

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

    if (!hasPlatformSuperAdminClaim(request.auth.token)) {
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

    if (!administrator.emailVerified) {
      throw new HttpsError(
        'failed-precondition',
        'The initial administrator email must be verified before organisation access is provisioned.',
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
          activeUserCount: 1,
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
 * Returns a bounded organisation directory for the Platform Super Admin.
 * Reads are performed with the Admin SDK after verifying the server claim.
 */
export const listPlatformOrganizations = onCall(
  { region: REGION },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in before viewing organisations.');
    }
    if (!hasPlatformSuperAdminClaim(request.auth.token)) {
      throw new HttpsError('permission-denied', 'Platform administrator access is required.');
    }

    const pageSize = Math.min(
      Math.max(Number(request.data?.pageSize) || 50, 1),
      100,
    );
    const cursor = typeof request.data?.cursor === 'string'
      ? request.data.cursor
      : null;

    try {
      let query = db.collection('organizations')
        .orderBy('createdAt', 'desc')
        .limit(pageSize);

      if (cursor) {
        const cursorSnapshot = await db.collection('organizations').doc(cursor).get();
        if (!cursorSnapshot.exists) {
          throw new HttpsError('invalid-argument', 'The organisation page cursor is invalid.');
        }
        query = query.startAfter(cursorSnapshot);
      }

      const snapshot = await query.get();
      const organizations = snapshot.docs.map((document) => {
        const data = document.data();
        const createdAt = data.createdAt;
        const updatedAt = data.updatedAt;
        return {
          documentId: document.id,
          organizationId: typeof data.organizationId === 'string' ? data.organizationId : '',
          name: typeof data.name === 'string' ? data.name : '',
          shortName: typeof data.shortName === 'string' ? data.shortName : '',
          code: typeof data.code === 'string' ? data.code : '',
          type: typeof data.type === 'string' ? data.type : 'other',
          email: typeof data.email === 'string' ? data.email : '',
          status: typeof data.status === 'string' ? data.status : 'pending',
          createdAt: createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : null,
          updatedAt: updatedAt instanceof Timestamp ? updatedAt.toDate().toISOString() : null,
        };
      });

      return {
        organizations,
        nextCursor: snapshot.size === pageSize ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null : null,
        generatedAt: new Date().toISOString(),
      };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      console.error('Platform organisation directory query failed.');
      throw new HttpsError('internal', 'The organisation directory is temporarily unavailable.');
    }
  },
);

/**
 * Returns live, read-only platform metrics for an authenticated Super Admin.
 * All reads use the Admin SDK and are guarded by the server-verified custom claim.
 */
export const getPlatformOverview = onCall(
  { region: REGION },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in before accessing platform metrics.');
    }

    if (!hasPlatformSuperAdminClaim(request.auth.token)) {
      throw new HttpsError('permission-denied', 'Platform administrator access is required.');
    }

    try {
      const [
        organizations,
        activeOrganizations,
        userProfiles,
        platformAuditEvents,
        recentAudit,
      ] = await Promise.all([
        db.collection('organizations').count().get(),
        db.collection('organizations').where('status', '==', 'active').count().get(),
        db.collection('users').count().get(),
        db.collection('platformAuditLogs').count().get(),
        db.collection('platformAuditLogs')
          .orderBy('createdAt', 'desc')
          .limit(8)
          .get(),
      ]);

      return {
        generatedAt: new Date().toISOString(),
        metrics: {
          organizations: organizations.data().count,
          activeOrganizations: activeOrganizations.data().count,
          userProfiles: userProfiles.data().count,
          platformAuditEvents: platformAuditEvents.data().count,
        },
        recentActivity: recentAudit.docs.map((document) => {
          const data = document.data();
          const createdAt = data.createdAt;
          return {
            id: document.id,
            action: typeof data.action === 'string' ? data.action : 'platform.activity',
            entityType: typeof data.entityType === 'string' ? data.entityType : 'platform',
            summary: typeof data.summary === 'string' ? data.summary : 'Platform activity recorded.',
            createdAt: createdAt instanceof Timestamp
              ? createdAt.toDate().toISOString()
              : null,
          };
        }),
      };
    } catch {
      console.error('Platform overview query failed.');
      throw new HttpsError('internal', 'Platform overview data is temporarily unavailable.');
    }
  },
);



/**
 * Returns a bounded directory of provisioned user profiles for the
 * Platform Super Admin. Authentication credentials and custom claims are
 * deliberately excluded from the response.
 */
export const listPlatformUsers = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in before viewing platform users.');
  }
  if (!hasPlatformSuperAdminClaim(request.auth.token)) {
    throw new HttpsError('permission-denied', 'Platform administrator access is required.');
  }

  const requestedPageSize = Number(request.data?.pageSize);
  const pageSize = Number.isInteger(requestedPageSize)
    ? Math.min(Math.max(requestedPageSize, 1), 100)
    : 50;
  const cursor = typeof request.data?.cursor === 'string'
    ? request.data.cursor
    : null;

  try {
    let query = db.collection('users')
      .orderBy('createdAt', 'desc')
      .limit(pageSize);

    if (cursor) {
      const cursorSnapshot = await db.collection('users').doc(cursor).get();
      if (!cursorSnapshot.exists) {
        throw new HttpsError('invalid-argument', 'The user directory cursor is invalid.');
      }
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.get();
    const users = snapshot.docs.map((document) => {
      const data = document.data();
      const memberships = Array.isArray(data.memberships)
        ? data.memberships.slice(0, 50).flatMap((entry: unknown) => {
          if (!entry || typeof entry !== 'object') return [];
          const item = entry as Record<string, unknown>;
          return [{
            organizationDocId: typeof item.organizationDocId === 'string' ? item.organizationDocId : '',
            organizationId: typeof item.organizationId === 'string' ? item.organizationId : '',
            organizationName: typeof item.organizationName === 'string' ? item.organizationName : '',
            role: typeof item.role === 'string' ? item.role : 'unknown',
            status: typeof item.status === 'string' ? item.status : 'unknown',
          }];
        })
        : [];
      const createdAt = data.createdAt;
      const updatedAt = data.updatedAt;
      return {
        uid: document.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : '',
        email: typeof data.email === 'string' ? data.email : '',
        memberships,
        createdAt: createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : null,
        updatedAt: updatedAt instanceof Timestamp ? updatedAt.toDate().toISOString() : null,
      };
    });

    return {
      users,
      nextCursor: snapshot.size === pageSize
        ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null
        : null,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error('Platform user directory query failed.');
    throw new HttpsError('internal', 'The platform user directory is temporarily unavailable.');
  }
});



const organizationMembershipSchema = z.object({
  organizationDocId: z.string().trim().min(1).max(128),
  email: z.string().trim().email().max(254),
  role: z.enum([
    'organization_admin',
    'field_coordinator',
    'lead_observer',
    'field_observer',
    'reporting_analyst',
    'read_only_reviewer',
  ]),
}).strict();

/**
 * Assigns an existing, verified Firebase identity to one licensed organisation.
 * The platform claim, organisation capacity, membership and both audit records
 * are checked/written by the trusted backend in a single transaction.
 */
export const assignOrganizationMembership = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in before assigning organisation access.');
  }
  if (!hasPlatformSuperAdminClaim(request.auth.token)) {
    throw new HttpsError('permission-denied', 'Platform administrator access is required.');
  }

  const parsed = organizationMembershipSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'The organisation, email or role is invalid.', parsed.error.flatten());
  }

  let target;
  try {
    target = await getAuth().getUserByEmail(parsed.data.email);
  } catch {
    throw new HttpsError('not-found', 'This email does not belong to an existing Firebase account. The user must sign in and verify their email first.');
  }
  if (target.disabled) {
    throw new HttpsError('failed-precondition', 'The target Firebase account is disabled.');
  }
  if (!target.emailVerified) {
    throw new HttpsError('failed-precondition', 'The target account email must be verified before access is assigned.');
  }

  const organizationRef = db.collection('organizations').doc(parsed.data.organizationDocId);
  const membershipRef = organizationRef.collection('memberships').doc(target.uid);
  const userRef = db.collection('users').doc(target.uid);
  const organizationAuditRef = organizationRef.collection('auditLogs').doc();
  const platformAuditRef = db.collection('platformAuditLogs').doc();
  const now = Timestamp.now();

  try {
    const assigned = await db.runTransaction(async (transaction) => {
      const [organizationSnapshot, membershipSnapshot, userSnapshot] = await Promise.all([
        transaction.get(organizationRef),
        transaction.get(membershipRef),
        transaction.get(userRef),
      ]);
      if (!organizationSnapshot.exists) {
        throw new HttpsError('not-found', 'The selected organisation does not exist.');
      }
      if (membershipSnapshot.exists && membershipSnapshot.data()?.status === 'active') {
        throw new HttpsError('already-exists', 'This user already has active membership in the selected organisation.');
      }

      const organization = organizationSnapshot.data()!;
      const startsAt = organization.licenseStartsAt as Timestamp | undefined;
      const endsAt = organization.licenseEndsAt as Timestamp | undefined;
      if (
        organization.status !== 'active'
        || organization.licenseStatus !== 'active'
        || !startsAt || !endsAt
        || now.toMillis() < startsAt.toMillis()
        || now.toMillis() > endsAt.toMillis()
      ) {
        throw new HttpsError('failed-precondition', 'The organisation does not have a currently active licence.');
      }

      const licenseDocId = organization.activeLicenseDocId;
      if (typeof licenseDocId !== 'string' || !licenseDocId) {
        throw new HttpsError('failed-precondition', 'The organisation has no active licence record.');
      }
      const licenseRef = organizationRef.collection('licences').doc(licenseDocId);
      const licenseSnapshot = await transaction.get(licenseRef);
      if (!licenseSnapshot.exists || licenseSnapshot.data()?.status !== 'active') {
        throw new HttpsError('failed-precondition', 'The active licence record could not be verified.');
      }

      const license = licenseSnapshot.data()!;
      let observedActiveUsers = 0;
      if (license.activeUserCount === undefined) {
        // Backfill legacy licence records inside the same transaction. The
        // licence document is also updated below, serialising concurrent
        // assignments even while the counter is first established.
        const activeMemberships = await transaction.get(
          organizationRef.collection('memberships').where('status', '==', 'active'),
        );
        observedActiveUsers = activeMemberships.size;
      }
      let nextCount: number;
      try {
        nextCount = nextActiveUserCount(
          license.activeUserCount,
          observedActiveUsers,
          license.maximumUsers,
        );
      } catch {
        throw new HttpsError('failed-precondition', 'The licence user counter requires administrator review.');
      }
      if (
        typeof license.maximumUsers === 'number'
        && nextCount > license.maximumUsers
      ) {
        throw new HttpsError('resource-exhausted', 'The organisation has reached its licensed user limit.');
      }

      const membership = {
        uid: target.uid,
        email: target.email ?? parsed.data.email,
        organizationDocId: organizationRef.id,
        organizationId: typeof organization.organizationId === 'string' ? organization.organizationId : '',
        role: parsed.data.role,
        status: 'active',
        createdAt: membershipSnapshot.exists
          ? membershipSnapshot.data()?.createdAt ?? now
          : now,
        updatedAt: now,
      };
      const summary = {
        organizationDocId: organizationRef.id,
        organizationId: membership.organizationId,
        organizationName: typeof organization.name === 'string' ? organization.name : '',
        role: parsed.data.role,
        status: 'active',
      };
      const existingSummaries = Array.isArray(userSnapshot.data()?.memberships)
        ? userSnapshot.data()!.memberships.filter((entry: unknown) => (
          !!entry && typeof entry === 'object'
          && (entry as Record<string, unknown>).organizationDocId !== organizationRef.id
        ))
        : [];
      transaction.update(licenseRef, {
        activeUserCount: nextCount,
        updatedAt: now,
      });
      transaction.set(membershipRef, membership, { merge: true });
      transaction.set(userRef, {
        uid: target.uid,
        displayName: target.displayName ?? '',
        email: target.email ?? parsed.data.email,
        memberships: [...existingSummaries, summary],
        updatedAt: now,
        ...(!userSnapshot.exists ? { createdAt: now } : {}),
      }, { merge: true });

      const audit = {
        actorUid: request.auth!.uid,
        action: 'organization.membership_assigned',
        entityType: 'membership',
        entityId: target.uid,
        organizationDocId: organizationRef.id,
        summary: `Organisation access assigned to ${target.email ?? parsed.data.email} as ${parsed.data.role}.`,
        createdAt: now,
      };
      transaction.create(organizationAuditRef, audit);
      transaction.create(platformAuditRef, {
        ...audit,
        action: 'platform.organization_membership_assigned',
        entityType: 'organization_membership',
        entityId: `${organizationRef.id}:${target.uid}`,
        organizationId: organization.organizationId ?? '',
      });
      return { uid: target.uid, email: target.email ?? parsed.data.email, role: parsed.data.role };
    });
    return { success: true, ...assigned };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error('Organisation membership assignment failed.');
    throw new HttpsError('internal', 'Organisation access could not be assigned. Please retry.');
  }
});

/** Read-only, paginated platform-level audit events for the Super Admin. */
export const listPlatformAuditEvents = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in before viewing platform audit events.');
  }
  if (!hasPlatformSuperAdminClaim(request.auth.token)) {
    throw new HttpsError('permission-denied', 'Platform administrator access is required.');
  }

  const requestedPageSize = Number(request.data?.pageSize);
  const pageSize = Number.isInteger(requestedPageSize)
    ? Math.min(Math.max(requestedPageSize, 1), 100)
    : 50;
  const cursor = typeof request.data?.cursor === 'string' ? request.data.cursor : null;

  try {
    let query = db.collection('platformAuditLogs')
      .orderBy('createdAt', 'desc')
      .limit(pageSize);
    if (cursor) {
      const cursorSnapshot = await db.collection('platformAuditLogs').doc(cursor).get();
      if (!cursorSnapshot.exists) {
        throw new HttpsError('invalid-argument', 'The audit page cursor is invalid.');
      }
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.get();
    return {
      events: snapshot.docs.map((document) => {
        const data = document.data();
        const createdAt = data.createdAt;
        return {
          id: document.id,
          actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
          actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : '',
          action: typeof data.action === 'string' ? data.action : 'platform.activity',
          entityType: typeof data.entityType === 'string' ? data.entityType : 'platform',
          entityId: typeof data.entityId === 'string' ? data.entityId : '',
          summary: typeof data.summary === 'string' ? data.summary : 'Platform activity recorded.',
          createdAt: createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : null,
        };
      }),
      nextCursor: snapshot.size === pageSize
        ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null
        : null,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error('Platform audit directory query failed.');
    throw new HttpsError('internal', 'The platform audit directory is temporarily unavailable.');
  }
});

const forumCreateSchema = z.object({
  title: z.string().trim().min(3).max(180),
  publicBody: z.string().trim().min(2).max(180),
  department: z.string().trim().max(180).optional(),
  programmeContext: z.string().trim().max(500).optional(),
  county: z.string().trim().min(2).max(80),
  constituency: z.string().trim().max(100).optional(),
  ward: z.string().trim().max(100).optional(),
  venue: z.string().trim().min(2).max(240),
  eventDate: dateSchema,
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  status: z.enum(['planned', 'scheduled', 'completed', 'cancelled']),
}).strict().refine((value) => value.endTime > value.startTime, {
  message: 'End time must be later than start time.',
  path: ['endTime'],
});

async function requireOrganizationRole(uid: string, organizationDocId: string, allowedRoles: string[]) {
  const organizationRef = db.collection('organizations').doc(organizationDocId);
  const membershipRef = organizationRef.collection('memberships').doc(uid);
  const [organization, membership] = await Promise.all([organizationRef.get(), membershipRef.get()]);
  if (!organization.exists || !membership.exists) {
    throw new HttpsError('permission-denied', 'Active organisation membership is required.');
  }
  const org = organization.data()!;
  const member = membership.data()!;
  const now = Timestamp.now();
  const startsAt = org.licenseStartsAt as Timestamp | undefined;
  const endsAt = org.licenseEndsAt as Timestamp | undefined;
  if (
    org.status !== 'active' || org.licenseStatus !== 'active'
    || !startsAt || !endsAt
    || now.toMillis() < startsAt.toMillis() || now.toMillis() > endsAt.toMillis()
    || member.status !== 'active' || !allowedRoles.includes(String(member.role))
  ) {
    throw new HttpsError('permission-denied', 'Your organisation role or licence does not permit this action.');
  }
  return { organizationRef, role: String(member.role) };
}

export const listOrganizationForums = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in before viewing forums.');
  const organizationDocId = request.data?.organizationDocId;
  if (typeof organizationDocId !== 'string' || !organizationDocId.trim()) {
    throw new HttpsError('invalid-argument', 'An organisation is required.');
  }
  await requireOrganizationRole(request.auth.uid, organizationDocId, [
    'organization_admin', 'field_coordinator', 'lead_observer', 'field_observer',
    'reporting_analyst', 'read_only_reviewer',
  ]);
  const pageSize = Math.min(Math.max(Number(request.data?.pageSize) || 50, 1), 100);
  const cursor = typeof request.data?.cursor === 'string' ? request.data.cursor : null;
  try {
    const forumsRef = db.collection('organizations').doc(organizationDocId).collection('forums');
    let query = forumsRef.orderBy('eventDate', 'desc').limit(pageSize);
    if (cursor) {
      const cursorDoc = await forumsRef.doc(cursor).get();
      if (!cursorDoc.exists) throw new HttpsError('invalid-argument', 'The forum page cursor is invalid.');
      query = query.startAfter(cursorDoc);
    }
    const snapshot = await query.get();
    return {
      forums: snapshot.docs.map((document) => {
        const data = document.data();
        return {
          documentId: document.id,
          forumId: typeof data.forumId === 'string' ? data.forumId : '',
          title: typeof data.title === 'string' ? data.title : '',
          publicBody: typeof data.publicBody === 'string' ? data.publicBody : '',
          county: typeof data.county === 'string' ? data.county : '',
          constituency: typeof data.constituency === 'string' ? data.constituency : '',
          ward: typeof data.ward === 'string' ? data.ward : '',
          venue: typeof data.venue === 'string' ? data.venue : '',
          eventDate: typeof data.eventDate === 'string' ? data.eventDate : '',
          startTime: typeof data.startTime === 'string' ? data.startTime : '',
          endTime: typeof data.endTime === 'string' ? data.endTime : '',
          status: typeof data.status === 'string' ? data.status : 'planned',
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null,
        };
      }),
      nextCursor: snapshot.size === pageSize ? snapshot.docs.at(-1)?.id ?? null : null,
    };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error('Organisation forum directory query failed.');
    throw new HttpsError('internal', 'The forum directory is temporarily unavailable.');
  }
});

export const createOrganizationForum = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in before creating a forum.');
  const organizationDocId = request.data?.organizationDocId;
  if (typeof organizationDocId !== 'string' || !organizationDocId.trim()) {
    throw new HttpsError('invalid-argument', 'An organisation is required.');
  }
  const parsed = forumCreateSchema.safeParse(request.data?.forum);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Forum details are invalid.', parsed.error.flatten());
  }
  const input = parsed.data;
  const { organizationRef } = await requireOrganizationRole(
    request.auth.uid, organizationDocId, ['organization_admin', 'field_coordinator'],
  );
  const forumRef = organizationRef.collection('forums').doc();
  const auditRef = organizationRef.collection('auditLogs').doc();
  const now = FieldValue.serverTimestamp();
  try {
    await db.runTransaction(async (transaction) => {
      transaction.create(forumRef, {
        ...cleanUndefined(input as unknown as Record<string, unknown>),
        forumId: forumRef.id,
        organizationDocId,
        createdByUid: request.auth!.uid,
        createdAt: now,
        updatedAt: now,
      });
      transaction.create(auditRef, {
        actorUid: request.auth!.uid,
        action: 'forum.created',
        entityType: 'forum',
        entityId: forumRef.id,
        organizationDocId,
        summary: 'Forum created: ' + input.title,
        createdAt: now,
      });
    });
    return { success: true, forumId: forumRef.id };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error('Organisation forum creation failed.');
    throw new HttpsError('internal', 'The forum could not be created.');
  }
});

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


/**
 * One-time owner-controlled first platform administrator bootstrap.
 * Configure the token as a Firebase secret and the nominated email as a
 * Firebase parameter before deploying this function.
 */
export const bootstrapFirstPlatformAdmin = onCall(
  { region: REGION, secrets: [platformBootstrapToken] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in before platform activation.');
    }

    const suppliedToken = request.data?.bootstrapToken;
    if (typeof suppliedToken !== 'string' || suppliedToken.length < 32) {
      throw new HttpsError('permission-denied', 'Platform activation is not authorised.');
    }

    const expectedToken = platformBootstrapToken.value();
    const suppliedBuffer = Buffer.from(suppliedToken, 'utf8');
    const expectedBuffer = Buffer.from(expectedToken, 'utf8');
    if (
      expectedBuffer.length < 32
      || suppliedBuffer.length !== expectedBuffer.length
      || !timingSafeEqual(suppliedBuffer, expectedBuffer)
    ) {
      throw new HttpsError('permission-denied', 'Platform activation is not authorised.');
    }

    const configuredEmail = platformBootstrapEmail.value().trim().toLowerCase();
    const tokenEmail = typeof request.auth.token.email === 'string'
      ? request.auth.token.email.trim().toLowerCase()
      : '';

    if (
      request.auth.token.email_verified !== true
      || !configuredEmail
      || tokenEmail !== configuredEmail
    ) {
      throw new HttpsError(
        'permission-denied',
        'The signed-in account is not the verified nominated platform administrator.',
      );
    }

    const administrator = await getAuth().getUser(request.auth.uid);
    if (
      administrator.disabled
      || !administrator.emailVerified
      || administrator.email?.trim().toLowerCase() !== configuredEmail
    ) {
      throw new HttpsError(
        'permission-denied',
        'The signed-in account is not eligible for platform activation.',
      );
    }

    const lockRef = db.doc('platformBootstrap/firstPlatformAdmin');
    const profileRef = db.doc('users/' + administrator.uid);
    const auditRef = db.doc('platformAuditLogs/first-platform-admin-bootstrap');

    try {
      await db.runTransaction(async (transaction) => {
        const lock = await transaction.get(lockRef);
        let lockAction: 'create' | 'resume' | 'repair-claim';
        try {
          lockAction = getBootstrapLockAction(
            lock.exists
              ? {
                uid: lock.get('uid'),
                status: lock.get('status'),
              }
              : null,
            administrator.uid,
            administrator.customClaims?.platformSuperAdmin === true,
          );
        } catch {
          throw new HttpsError(
            'already-exists',
            'The first platform administrator has already been provisioned or the bootstrap lock requires review.',
          );
        }

        if (lockAction === 'create') {
          transaction.create(lockRef, {
            uid: administrator.uid,
            email: configuredEmail,
            status: 'provisioning',
            createdAt: FieldValue.serverTimestamp(),
          });
        } else if (lockAction === 'resume') {
          // Older in-progress locks had no status field. Upgrade them safely
          // so a successful activation can be permanently marked completed.
          transaction.update(lockRef, {
            status: 'provisioning',
            lastAttemptAt: FieldValue.serverTimestamp(),
          });
        }
        // A completed lock with a missing claim is a narrowly scoped recovery
        // path for the same nominated UID; do not reopen the completed lock.
      });

      // Preserve unrelated claims; only trusted backend code sets this claim.
      await getAuth().setCustomUserClaims(administrator.uid, {
        ...(administrator.customClaims ?? {}),
        platformSuperAdmin: true,
      });

      await db.runTransaction(async (transaction) => {
        const [lock, profile, audit] = await Promise.all([
          transaction.get(lockRef),
          transaction.get(profileRef),
          transaction.get(auditRef),
        ]);

        if (!lock.exists || lock.get('uid') !== administrator.uid) {
          throw new HttpsError('permission-denied', 'Platform bootstrap lock is invalid.');
        }

        const profileData: Record<string, unknown> = {
          uid: administrator.uid,
          displayName: administrator.displayName ?? '',
          email: administrator.email ?? configuredEmail,
          platformRole: 'platform_super_admin',
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (!profile.exists) {
          profileData.createdAt = FieldValue.serverTimestamp();
          profileData.memberships = [];
        }

        transaction.set(profileRef, profileData, { merge: true });

        if (!audit.exists) {
          transaction.create(auditRef, {
            actorUid: administrator.uid,
            action: 'platform.first_admin_bootstrapped',
            entityType: 'platform',
            entityId: 'firstPlatformAdmin',
            summary: 'First platform administrator provisioned through owner-controlled bootstrap.',
            createdAt: FieldValue.serverTimestamp(),
          });
        }

        // Finalise the lock atomically with profile and audit provisioning.
        // If this transaction fails, the lock remains "provisioning" and the
        // nominated account can safely retry; after success, retries are denied.
        transaction.update(lockRef, {
          status: 'completed',
          completedAt: FieldValue.serverTimestamp(),
        });
      });

      return { success: true, platformSuperAdmin: true };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      console.error('First platform administrator bootstrap failed.');
      throw new HttpsError(
        'internal',
        'Platform administrator activation could not be completed. Retry using the same nominated account.',
      );
    }
  },
);
