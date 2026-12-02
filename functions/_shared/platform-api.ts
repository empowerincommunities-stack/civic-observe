export interface PlatformEnvironment {
  FIREBASE_PROJECT_ID?: string;
  PLATFORM_ADMIN_BOOTSTRAP_EMAIL?: string;
  APP_ORIGIN?: string;
}

const DEFAULT_FIREBASE_PROJECT_ID = 'civic-observer';
const DEFAULT_PLATFORM_ADMIN_EMAIL = 'empoweringcommunities@gmail.com';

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

async function checkOrigin(request: Request, env: PlatformEnvironment): Promise<Response | null> {
  const origin = request.headers.get('origin');
  if (env.APP_ORIGIN && origin && origin !== env.APP_ORIGIN) return json({ error: 'Origin not allowed.' }, 403);
  if (origin && new URL(request.url).origin !== origin && !env.APP_ORIGIN) return json({ error: 'Cross-origin request denied.' }, 403);
  return null;
}

function bearerToken(request: Request): string {
  const authorization = request.headers.get('authorization') || '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
}

async function authenticate(request: Request, env: PlatformEnvironment): Promise<{ claims: Record<string, unknown>; idToken: string }> {
  const idToken = bearerToken(request);
  if (!idToken) throw new Error('Sign in is required.');
  const claims = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID);
  return { claims, idToken };
}

/**
 * The owner-nominated, verified Firebase identity is the zero-key platform
 * authority. Existing Firebase custom claims remain supported for later admins.
 */
function isPlatformAdmin(claims: Record<string, unknown>, env: PlatformEnvironment): boolean {
  if (claims.platformSuperAdmin === true) return true;
  const nominatedEmail = (env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL || DEFAULT_PLATFORM_ADMIN_EMAIL).trim().toLowerCase();
  const tokenEmail = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  return Boolean(nominatedEmail)
    && tokenEmail === nominatedEmail
    && claims.email_verified === true;
}

export async function getPlatformAccess(request: Request, env: PlatformEnvironment): Promise<Response> {
  const originError = await checkOrigin(request, env);
  if (originError) return originError;
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  try {
    const { claims } = await authenticate(request, env);
    const platformAdmin = isPlatformAdmin(claims, env);
    const nominatedEmail = (env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL || DEFAULT_PLATFORM_ADMIN_EMAIL).trim().toLowerCase();
    const tokenEmail = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
    const reason = claims.platformSuperAdmin === true
      ? 'custom_platform_admin_claim'
      : platformAdmin
        ? 'verified_nominated_owner'
        : claims.email_verified !== true
          ? 'firebase_email_not_verified'
          : tokenEmail !== nominatedEmail
            ? 'firebase_email_does_not_match_nominated_owner'
            : 'platform_access_not_granted';
    return json({ platformAdmin, reason });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const reason = message.includes('Sign in')
      ? 'missing_bearer_token'
      : message.includes('claims are invalid')
        ? 'firebase_project_or_token_claim_mismatch'
        : message.includes('keys are unavailable')
          ? 'firebase_verification_keys_unavailable'
          : message.includes('key was not found')
            ? 'firebase_signing_key_not_found'
            : 'firebase_identity_token_verification_failed';
    return json({
      error: message.includes('Sign in') ? message : 'Identity verification failed.',
      reason,
    }, 401);
  }
}

async function aggregateCount(
  projectId: string,
  idToken: string,
  collection: string,
  filter?: unknown,
): Promise<number> {
  const structuredQuery: Record<string, unknown> = { from: [{ collectionId: collection }] };
  if (filter) structuredQuery.where = filter;
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runAggregationQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ structuredAggregationQuery: { structuredQuery, aggregations: [{ alias: 'total', count: {} }] } }),
  });
  if (!response.ok) throw new Error('Platform metrics query was denied or unavailable.');
  const rows = await response.json() as Array<{ result?: { aggregateFields?: { total?: { integerValue?: string } } } }>;
  return Number(rows[0]?.result?.aggregateFields?.total?.integerValue || 0);
}

async function recentAudit(projectId: string, idToken: string): Promise<Array<Record<string, unknown>>> {
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'platformAuditLogs' }],
      orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
      limit: 8,
    } }),
  });
  if (!response.ok) throw new Error('Platform activity query was denied or unavailable.');
  const rows = await response.json() as Array<{ document?: {
    name: string;
    fields?: Record<string, Record<string, unknown>>;
  } }>;
  return rows.flatMap((row) => {
    const document = row.document;
    if (!document) return [];
    const fields = document.fields || {};
    const getString = (key: string) => String(fields[key]?.stringValue || '');
    return [{
      id: document.name.split('/').pop() || '',
      action: getString('action'),
      entityType: getString('entityType'),
      summary: getString('summary'),
      createdAt: fields.createdAt?.timestampValue || null,
    }];
  });
}

export async function getPlatformOverview(request: Request, env: PlatformEnvironment): Promise<Response> {
  const originError = await checkOrigin(request, env);
  if (originError) return originError;
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  try {
    const { claims, idToken } = await authenticate(request, env);
    if (!isPlatformAdmin(claims, env)) return json({ error: 'Platform administrator access is required.' }, 403);
    const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID;
    const activeFilter = {
      fieldFilter: {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'active' },
      },
    };
    const [organizations, activeOrganizations, userProfiles, platformAuditEvents, recentActivity] = await Promise.all([
      aggregateCount(projectId, idToken, 'organizations'),
      aggregateCount(projectId, idToken, 'organizations', activeFilter),
      aggregateCount(projectId, idToken, 'users'),
      aggregateCount(projectId, idToken, 'platformAuditLogs'),
      recentAudit(projectId, idToken),
    ]);
    return json({
      generatedAt: new Date().toISOString(),
      metrics: { organizations, activeOrganizations, userProfiles, platformAuditEvents },
      recentActivity,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const status = message.includes('Sign in') ? 401 : 503;
    return json({
      error: status === 401
        ? 'Sign in is required.'
        : 'Platform data is unavailable. Confirm the Firestore owner-email rules are deployed and retry.',
    }, status);
  }
}

export function platformOptions(request: Request, env: PlatformEnvironment): Response {
  const requestOrigin = new URL(request.url).origin;
  const origin = request.headers.get('origin') || requestOrigin;
  if ((env.APP_ORIGIN && origin !== env.APP_ORIGIN) || (!env.APP_ORIGIN && origin !== requestOrigin)) {
    return json({ error: 'Origin not allowed.' }, 403);
  }
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '600',
      vary: 'Origin',
    },
  });
}
