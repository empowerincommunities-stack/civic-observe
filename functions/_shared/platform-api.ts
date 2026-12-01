export interface PlatformEnvironment {
  FIREBASE_PROJECT_ID: string;
  FIREBASE_SERVICE_ACCOUNT_JSON: string;
  PLATFORM_ADMIN_BOOTSTRAP_EMAIL: string;
  PLATFORM_ADMIN_BOOTSTRAP_TOKEN: string;
  APP_ORIGIN?: string;
}

interface FirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  claims: Record<string, unknown>;
}

interface FirestoreDocument {
  name: string;
  updateTime?: string;
  fields?: Record<string, FirestoreValue>;
}

type FirestoreValue = Record<string, unknown>;

let cachedKeys: { keys: JsonWebKey[]; expiresAt: number } | null = null;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function decodeBase64Url(value: string): Uint8Array {
  const normalised = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '='));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJwtPart<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as T;
}

function pemToBytes(pem: string): Uint8Array {
  const base64 = pem.replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '').replace(/\s/g, '');
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function encodeJwtPart(value: unknown): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

async function verifyFirebaseIdToken(token: string, projectId: string): Promise<Record<string, unknown>> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid identity token.');
  const header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeJwtPart<Record<string, unknown>>(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unsupported identity token.');

  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== `https://securetoken.google.com/${projectId}`
    || claims.aud !== projectId
    || typeof claims.sub !== 'string'
    || claims.sub.length === 0
    || typeof claims.exp !== 'number'
    || claims.exp <= now
    || typeof claims.iat !== 'number'
    || claims.iat > now + 60) {
    throw new Error('Identity token claims are invalid.');
  }

  if (!cachedKeys || cachedKeys.expiresAt < now) {
    const response = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
    if (!response.ok) throw new Error('Identity verification keys are unavailable.');
    const data = await response.json() as { keys: JsonWebKey[] };
    cachedKeys = { keys: data.keys, expiresAt: now + 1800 };
  }

  const jwk = cachedKeys.keys.find((key) => (key as JsonWebKey & { kid?: string }).kid === header.kid);
  if (!jwk) throw new Error('Identity verification key was not found.');
  const publicKey = await crypto.subtle.importKey(
    'jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'],
  );
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', publicKey,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!valid) throw new Error('Identity token signature is invalid.');
  return claims;
}

async function serviceAccessToken(env: PlatformEnvironment): Promise<string> {
  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as {
    client_email: string; private_key: string; token_uri?: string;
  };
  if (!account.client_email || !account.private_key) throw new Error('Service account configuration is invalid.');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encodeJwtPart({ alg: 'RS256', typ: 'JWT' })}.${encodeJwtPart({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/datastore',
    aud: account.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const key = await crypto.subtle.importKey(
    'pkcs8', pemToBytes(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'],
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const assertion = `${unsigned}.${toBase64Url(new Uint8Array(signature))}`;
  const response = await fetch(account.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!response.ok) throw new Error('Google service authorisation failed.');
  const result = await response.json() as { access_token?: string };
  if (!result.access_token) throw new Error('Google service token was not returned.');
  return result.access_token;
}

async function firebaseIdentityLookup(projectId: string, accessToken: string, uid: string): Promise<FirebaseIdentity> {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ localId: [uid] }),
  });
  if (!response.ok) throw new Error('The Firebase account could not be verified.');
  const data = await response.json() as { users?: Array<{
    localId: string; email?: string; emailVerified?: boolean; displayName?: string;
    disabled?: boolean; customAttributes?: string;
  }> };
  const user = data.users?.[0];
  if (!user || user.localId !== uid || user.disabled) throw new Error('The Firebase account is unavailable.');
  let claims: Record<string, unknown> = {};
  if (user.customAttributes) {
    try { claims = JSON.parse(user.customAttributes) as Record<string, unknown>; } catch { throw new Error('Existing account claims are malformed.'); }
  }
  return {
    uid,
    email: user.email?.trim().toLowerCase() || '',
    emailVerified: user.emailVerified === true,
    displayName: user.displayName || '',
    claims,
  };
}

function stringValue(value: string): FirestoreValue { return { stringValue: value }; }
function timestampValue(value: string): FirestoreValue { return { timestampValue: value }; }
function arrayValue(values: FirestoreValue[]): FirestoreValue { return { arrayValue: { values } }; }

function documentName(projectId: string, path: string): string {
  return `projects/${projectId}/databases/(default)/documents/${path}`;
}

async function firestoreGet(projectId: string, accessToken: string, path: string): Promise<FirestoreDocument | null> {
  const response = await fetch(`https://firestore.googleapis.com/v1/${documentName(projectId, path)}`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Platform records could not be read.');
  return await response.json() as FirestoreDocument;
}

async function firestoreCommit(projectId: string, accessToken: string, writes: unknown[]): Promise<void> {
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ writes }),
  });
  if (!response.ok) throw new Error('The platform record transaction could not be committed.');
}

function writeUpdate(projectId: string, path: string, fields: Record<string, FirestoreValue>, mask: string[], updateTime?: string): unknown {
  return {
    update: { name: documentName(projectId, path), fields },
    updateMask: { fieldPaths: mask },
    currentDocument: updateTime ? { updateTime } : undefined,
  };
}

function writeCreate(projectId: string, path: string, fields: Record<string, FirestoreValue>): unknown {
  return {
    update: { name: documentName(projectId, path), fields },
    currentDocument: { exists: false },
  };
}

async function checkOrigin(request: Request, env: PlatformEnvironment): Promise<Response | null> {
  const origin = request.headers.get('origin');
  if (env.APP_ORIGIN && origin && origin !== env.APP_ORIGIN) return json({ error: 'Origin not allowed.' }, 403);
  if (origin && new URL(request.url).origin !== origin && !env.APP_ORIGIN) return json({ error: 'Cross-origin request denied.' }, 403);
  return null;
}

async function authenticate(request: Request, env: PlatformEnvironment): Promise<Record<string, unknown>> {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) throw new Error('Sign in is required.');
  return verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID);
}

async function equalSecret(supplied: string, expected: string): Promise<boolean> {
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(supplied)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(expected)),
  ]);
  const a = new Uint8Array(left), b = new Uint8Array(right);
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0 && supplied.length >= 32 && expected.length >= 32;
}

export async function bootstrapPlatformAdmin(request: Request, env: PlatformEnvironment): Promise<Response> {
  const originError = await checkOrigin(request, env);
  if (originError) return originError;
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  try {
    const claims = await authenticate(request, env);
    const body = await request.json() as { bootstrapToken?: unknown };
    if (typeof body.bootstrapToken !== 'string' || !(await equalSecret(body.bootstrapToken, env.PLATFORM_ADMIN_BOOTSTRAP_TOKEN || ''))) {
      return json({ error: 'Platform activation is not authorised.' }, 403);
    }
    const uid = String(claims.sub || '');
    const nominatedEmail = (env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
    if (claims.email_verified !== true || !nominatedEmail || String(claims.email || '').trim().toLowerCase() !== nominatedEmail) {
      return json({ error: 'This account is not the verified nominated platform administrator.' }, 403);
    }

    const accessToken = await serviceAccessToken(env);
    const identity = await firebaseIdentityLookup(env.FIREBASE_PROJECT_ID, accessToken, uid);
    if (!identity.emailVerified || identity.email !== nominatedEmail) return json({ error: 'The Firebase account is not eligible for activation.' }, 403);

    const lockPath = 'platformBootstrap/firstPlatformAdmin';
    let lock = await firestoreGet(env.FIREBASE_PROJECT_ID, accessToken, lockPath);
    if (lock) {
      const lockUid = lock.fields?.uid && 'stringValue' in lock.fields.uid ? String(lock.fields.uid.stringValue) : '';
      const lockStatus = lock.fields?.status && 'stringValue' in lock.fields.status ? String(lock.fields.status.stringValue) : '';
      if (lockUid !== uid || (lockStatus === 'completed' && identity.claims.platformSuperAdmin === true)) {
        return json({ error: 'First administrator bootstrap is already reserved or completed.' }, 409);
      }
      if (lockStatus !== 'completed' && lockStatus !== 'provisioning') return json({ error: 'Bootstrap lock requires administrator review.' }, 409);
    } else {
      try {
        await firestoreCommit(env.FIREBASE_PROJECT_ID, accessToken, [writeCreate(env.FIREBASE_PROJECT_ID, lockPath, {
          uid: stringValue(uid), email: stringValue(nominatedEmail), status: stringValue('provisioning'),
          createdAt: timestampValue(new Date().toISOString()),
        })]);
      } catch {
        return json({ error: 'Bootstrap was concurrently claimed. Retry once after checking account access.' }, 409);
      }
      lock = await firestoreGet(env.FIREBASE_PROJECT_ID, accessToken, lockPath);
      if (!lock) throw new Error('Bootstrap lock could not be confirmed.');
    }

    const customClaims = { ...identity.claims, platformSuperAdmin: true };
    const updateAuth = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:update`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(customClaims) }),
    });
    if (!updateAuth.ok) throw new Error('The administrator access claim could not be issued.');

    const profile = await firestoreGet(env.FIREBASE_PROJECT_ID, accessToken, `users/${uid}`);
    const profileFields: Record<string, FirestoreValue> = {
      uid: stringValue(uid),
      displayName: stringValue(identity.displayName),
      email: stringValue(identity.email),
      platformRole: stringValue('platform_super_admin'),
      updatedAt: timestampValue(new Date().toISOString()),
    };
    const profileMask = Object.keys(profileFields);
    if (!profile) {
      profileFields.createdAt = timestampValue(new Date().toISOString());
      profileFields.memberships = arrayValue([]);
      profileMask.push('createdAt', 'memberships');
    }

    const auditPath = 'platformAuditLogs/first-platform-admin-bootstrap';
    const audit = await firestoreGet(env.FIREBASE_PROJECT_ID, accessToken, auditPath);
    const finalLock = await firestoreGet(env.FIREBASE_PROJECT_ID, accessToken, lockPath);
    if (!finalLock?.updateTime) throw new Error('Bootstrap lock changed unexpectedly.');

    const writes: unknown[] = [
      writeUpdate(env.FIREBASE_PROJECT_ID, `users/${uid}`, profileFields, profileMask, profile?.updateTime),
      writeUpdate(env.FIREBASE_PROJECT_ID, lockPath, {
        status: stringValue('completed'),
        completedAt: timestampValue(new Date().toISOString()),
      }, ['status', 'completedAt'], finalLock.updateTime),
    ];
    if (!audit) {
      writes.push(writeCreate(env.FIREBASE_PROJECT_ID, auditPath, {
        actorUid: stringValue(uid),
        action: stringValue('platform.first_admin_bootstrapped'),
        entityType: stringValue('platform'),
        entityId: stringValue('firstPlatformAdmin'),
        summary: stringValue('First platform administrator provisioned through owner-controlled bootstrap.'),
        createdAt: timestampValue(new Date().toISOString()),
      }));
    }
    await firestoreCommit(env.FIREBASE_PROJECT_ID, accessToken, writes);
    return json({ success: true, platformSuperAdmin: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Activation failed.';
    const status = message.includes('Sign in') ? 401 : 500;
    return json({ error: status === 401 ? message : 'Secure administrator activation failed. The nominated account may retry safely.' }, status);
  }
}

async function aggregateCount(projectId: string, accessToken: string, collection: string, filter?: unknown): Promise<number> {
  const structuredQuery: Record<string, unknown> = { from: [{ collectionId: collection }] };
  if (filter) structuredQuery.where = filter;
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runAggregationQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ structuredAggregationQuery: { structuredQuery, aggregations: [{ alias: 'total', count: {} }] } }),
  });
  if (!response.ok) throw new Error('Platform metrics query failed.');
  const rows = await response.json() as Array<{ result?: { aggregateFields?: { total?: { integerValue?: string } } } }>;
  return Number(rows[0]?.result?.aggregateFields?.total?.integerValue || 0);
}

async function recentAudit(projectId: string, accessToken: string): Promise<Array<Record<string, unknown>>> {
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'platformAuditLogs' }],
      orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
      limit: 8,
    } }),
  });
  if (!response.ok) throw new Error('Platform activity query failed.');
  const rows = await response.json() as Array<{ document?: FirestoreDocument }>;
  return rows.flatMap((row) => {
    const doc = row.document;
    if (!doc) return [];
    const fields = doc.fields || {};
    const getString = (key: string) => String((fields[key] as { stringValue?: string } | undefined)?.stringValue || '');
    const timestamp = (fields.createdAt as { timestampValue?: string } | undefined)?.timestampValue;
    return [{
      id: doc.name.split('/').pop() || '',
      action: getString('action'),
      entityType: getString('entityType'),
      summary: getString('summary'),
      createdAt: timestamp || null,
    }];
  });
}

export async function getPlatformOverview(request: Request, env: PlatformEnvironment): Promise<Response> {
  const originError = await checkOrigin(request, env);
  if (originError) return originError;
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  try {
    const claims = await authenticate(request, env);
    if (claims.platformSuperAdmin !== true) return json({ error: 'Platform administrator access is required.' }, 403);
    const accessToken = await serviceAccessToken(env);
    const activeFilter = { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'active' } } };
    const [organizations, activeOrganizations, userProfiles, platformAuditEvents, recentActivity] = await Promise.all([
      aggregateCount(env.FIREBASE_PROJECT_ID, accessToken, 'organizations'),
      aggregateCount(env.FIREBASE_PROJECT_ID, accessToken, 'organizations', activeFilter),
      aggregateCount(env.FIREBASE_PROJECT_ID, accessToken, 'users'),
      aggregateCount(env.FIREBASE_PROJECT_ID, accessToken, 'platformAuditLogs'),
      recentAudit(env.FIREBASE_PROJECT_ID, accessToken),
    ]);
    return json({
      generatedAt: new Date().toISOString(),
      metrics: { organizations, activeOrganizations, userProfiles, platformAuditEvents },
      recentActivity,
    });
  } catch {
    return json({ error: 'Platform overview is temporarily unavailable.' }, 503);
  }
}

export function platformOptions(request: Request, env: PlatformEnvironment): Response {
  const origin = request.headers.get('origin') || new URL(request.url).origin;
  if (env.APP_ORIGIN && origin !== env.APP_ORIGIN) return json({ error: 'Origin not allowed.' }, 403);
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '600',
      vary: 'Origin',
    },
  });
}
