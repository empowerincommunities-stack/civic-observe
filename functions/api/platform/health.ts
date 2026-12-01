import type { PlatformEnvironment } from '../../_shared/platform-api';

interface PagesContext {
  request: Request;
  env: PlatformEnvironment;
}

export const onRequestGet = ({ request, env }: PagesContext): Response => {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: 'Origin not allowed.' }, { status: 403 });
  }

  let serviceAccountJsonValid = false;
  try {
    const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON || '') as {
      client_email?: string;
      private_key?: string;
    };
    serviceAccountJsonValid = Boolean(account.client_email && account.private_key);
  } catch {
    serviceAccountJsonValid = false;
  }

  return Response.json({
    service: 'CIVIC OBSERVE platform API',
    status: 'configuration-check',
    configuration: {
      firebaseProjectId: Boolean(env.FIREBASE_PROJECT_ID),
      serviceAccountJsonValid,
      nominatedAdminEmail: Boolean(env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL),
      bootstrapSecret: Boolean(env.PLATFORM_ADMIN_BOOTSTRAP_TOKEN && env.PLATFORM_ADMIN_BOOTSTRAP_TOKEN.length >= 32),
      appOrigin: Boolean(env.APP_ORIGIN),
    },
    checkedAt: new Date().toISOString(),
  }, {
    headers: { 'cache-control': 'no-store' },
  });
};
