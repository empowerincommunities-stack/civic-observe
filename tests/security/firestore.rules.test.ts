import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  it,
} from 'vitest';

let testEnv: RulesTestEnvironment;

const projectId = 'civic-observer';

beforeAll(async () => {
  const rules = readFileSync('firestore.rules', 'utf8');

  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    const now = Date.now();

    const activeOrganization = {
      status: 'active',
      licenseStatus: 'active',
      licenseStartsAt: Timestamp.fromMillis(now - 60_000),
      licenseEndsAt: Timestamp.fromMillis(
        now + 365 * 24 * 60 * 60 * 1000,
      ),
    };

    await setDoc(doc(db, 'organizations/org-a'), {
      ...activeOrganization,
      name: 'Organisation A',
    });

    await setDoc(doc(db, 'organizations/org-b'), {
      ...activeOrganization,
      name: 'Organisation B',
    });

    await setDoc(doc(db, 'organizations/org-pending'), {
      ...activeOrganization,
      name: 'Pending Organisation',
      status: 'pending',
      licenseStatus: 'pending',
    });

    await setDoc(doc(db, 'organizations/org-suspended'), {
      ...activeOrganization,
      name: 'Suspended Organisation',
      status: 'suspended',
      licenseStatus: 'suspended',
    });

    await setDoc(doc(db, 'organizations/org-expired'), {
      ...activeOrganization,
      name: 'Expired Organisation',
      licenseEndsAt: Timestamp.fromMillis(now - 60_000),
    });

    await setDoc(doc(db, 'organizations/org-not-started'), {
      ...activeOrganization,
      name: 'Future Licence Organisation',
      licenseStartsAt: Timestamp.fromMillis(
        now + 24 * 60 * 60 * 1000,
      ),
    });

    const memberships = [
      ['org-a', 'observer-1', 'field_observer'],
      ['org-b', 'observer-2', 'organization_admin'],
      ['org-a', 'admin-1', 'organization_admin'],
      ['org-a', 'suspended-1', 'organization_admin'],
      ['org-pending', 'pending-member', 'organization_admin'],
      ['org-suspended', 'suspended-org-member', 'organization_admin'],
      ['org-expired', 'expired-member', 'organization_admin'],
      ['org-not-started', 'future-member', 'organization_admin'],
    ] as const;

    for (const [orgId, uid, role] of memberships) {
      await setDoc(
        doc(db, `organizations/${orgId}/memberships/${uid}`),
        {
          uid,
          status: uid === 'suspended-1' ? 'suspended' : 'active',
          role,
        },
      );
    }

    await setDoc(doc(db, 'organizations/org-a/forums/forum-1'), {
      title: 'Forum in Organisation A',
    });

    await setDoc(doc(db, 'organizations/org-b/forums/forum-2'), {
      title: 'Forum in Organisation B',
    });

    for (const orgId of [
      'org-pending',
      'org-suspended',
      'org-expired',
      'org-not-started',
    ]) {
      await setDoc(
        doc(db, `organizations/${orgId}/forums/forum-1`),
        { title: `Forum in ${orgId}` },
      );
    }

    await setDoc(doc(db, 'organizations/org-a/assignments/assignment-1'), {
      forumId: 'forum-1',
    });

    await setDoc(doc(db, 'organizations/org-b/assignments/assignment-2'), {
      forumId: 'forum-2',
    });

    await setDoc(doc(db, 'organizations/org-a/reports/report-1'), {
      title: 'Organisation A report',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('CIVIC OBSERVE Firestore tenant security', () => {
  it('allows an active member with a valid licence to read their organisation forum', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertSucceeds(
      getDoc(doc(db, 'organizations/org-a/forums/forum-1')),
    );
  });

  it('blocks an active member from reading another organisation forum', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-b/forums/forum-2')),
    );
  });

  it('allows an active field observer to read organisation assignments', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertSucceeds(
      getDoc(doc(db, 'organizations/org-a/assignments/assignment-1')),
    );
  });

  it('blocks cross-organisation assignment access', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-b/assignments/assignment-2')),
    );
  });

  it('blocks suspended memberships', async () => {
    const db = testEnv.authenticatedContext('suspended-1').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-a/forums/forum-1')),
    );
  });

  it('blocks access to pending organisations', async () => {
    const db = testEnv.authenticatedContext('pending-member').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-pending/forums/forum-1')),
    );
  });

  it('blocks access to suspended organisations', async () => {
    const db = testEnv.authenticatedContext('suspended-org-member').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-suspended/forums/forum-1')),
    );
  });

  it('blocks access when the organisation licence has expired', async () => {
    const db = testEnv.authenticatedContext('expired-member').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-expired/forums/forum-1')),
    );
  });

  it('blocks access before the organisation licence start date', async () => {
    const db = testEnv.authenticatedContext('future-member').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-not-started/forums/forum-1')),
    );
  });

  it('blocks unauthenticated users from reading private forums', async () => {
    const db = testEnv.unauthenticatedContext().firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-a/forums/forum-1')),
    );
  });

  it('blocks direct browser writes to forums', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertFails(
      setDoc(doc(db, 'organizations/org-a/forums/unauthorised'), {
        title: 'Unauthorised forum',
      }),
    );
  });

  it('blocks members from changing their own organisation role', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertFails(
      setDoc(
        doc(db, 'organizations/org-a/memberships/observer-1'),
        {
          status: 'active',
          role: 'organization_admin',
        },
      ),
    );
  });

  it('blocks field observers from reading reports', async () => {
    const db = testEnv.authenticatedContext('observer-1').firestore();

    await assertFails(
      getDoc(doc(db, 'organizations/org-a/reports/report-1')),
    );
  });

  it('allows organisation administrators to read reports', async () => {
    const db = testEnv.authenticatedContext('admin-1').firestore();

    await assertSucceeds(
      getDoc(doc(db, 'organizations/org-a/reports/report-1')),
    );
  });

  it('allows the verified owner-nominated email to read platform records without a custom claim or organisation membership', async () => {
    const db = testEnv.authenticatedContext('owner-admin', {
      email: 'empoweringcommunities@gmail.com',
      email_verified: true,
    }).firestore();

    await assertSucceeds(getDoc(doc(db, 'platform/platformSettings')));
  });

  it('allows the verified owner-nominated email to list platform overview collections', async () => {
    const db = testEnv.authenticatedContext('owner-admin', {
      email: 'empoweringcommunities@gmail.com',
      email_verified: true,
    }).firestore();

    await assertSucceeds(getDocs(collection(db, 'organizations')));
    await assertSucceeds(getDocs(collection(db, 'users')));
    await assertSucceeds(getDocs(collection(db, 'platformAuditLogs')));
  });

  it('does not grant platform access to an unverified owner email', async () => {
    const db = testEnv.authenticatedContext('unverified-owner', {
      email: 'empoweringcommunities@gmail.com',
      email_verified: false,
    }).firestore();

    await assertFails(getDoc(doc(db, 'platform/platformSettings')));
  });

  it('allows a platform administrator without organisation membership to read platform records', async () => {
    const db = testEnv.authenticatedContext('platform-admin', {
      platformSuperAdmin: true,
    }).firestore();

    await assertSucceeds(getDoc(doc(db, 'platform/platformSettings')));
  });

  it('allows a platform administrator without organisation membership to read organisation records', async () => {
    const db = testEnv.authenticatedContext('platform-admin', {
      platformSuperAdmin: true,
    }).firestore();

    await assertSucceeds(
      getDoc(doc(db, 'organizations/org-a/forums/forum-1')),
    );
  });

  it('blocks ordinary authenticated users from reading platform records', async () => {
    const db = testEnv.authenticatedContext('ordinary-user').firestore();

    await assertFails(getDoc(doc(db, 'platform/platformSettings')));
  });

  it('allows a user to read their own profile without granting profile writes', async () => {
    const db = testEnv.authenticatedContext('profile-user').firestore();

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/profile-user'), {
        uid: 'profile-user',
        memberships: [],
      });
    });

    await assertSucceeds(getDoc(doc(db, 'users/profile-user')));
    await assertFails(setDoc(doc(db, 'users/profile-user'), {
      uid: 'profile-user',
      platformRole: 'platform_super_admin',
    }));
  });

  it('blocks organisation members from writing audit events directly', async () => {
    const db = testEnv.authenticatedContext('admin-1').firestore();

    await assertFails(
      setDoc(doc(db, 'organizations/org-a/auditLogs/forged-event'), {
        actorUid: 'admin-1',
        action: 'organization.membership_assigned',
      }),
    );
  });

  it('blocks platform administrators from writing membership records through the browser', async () => {
    const db = testEnv.authenticatedContext('platform-admin', {
      platformSuperAdmin: true,
    }).firestore();

    await assertFails(
      setDoc(doc(db, 'organizations/org-a/memberships/new-user'), {
        uid: 'new-user',
        status: 'active',
        role: 'organization_admin',
      }),
    );
  });

  it('blocks ordinary users from writing platform audit events', async () => {
    const db = testEnv.authenticatedContext('ordinary-user').firestore();

    await assertFails(
      setDoc(doc(db, 'platformAuditLogs/forged-event'), {
        actorUid: 'ordinary-user',
        action: 'platform.first_admin_bootstrapped',
      }),
    );
  });

  it('blocks unauthorised collection listing', async () => {
    const db = testEnv.unauthenticatedContext().firestore();

    await assertFails(
      getDocs(collection(db, 'organizations/org-a/forums')),
    );
  });
});
