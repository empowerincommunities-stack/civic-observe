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

  return Response.json({
    service: 'CIVIC OBSERVE platform API',
    status: 'configuration-check',
    configuration: {
      firebaseProjectId: env.FIREBASE_PROJECT_ID || 'civic-observer',
      nominatedAdminEmail: env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL || 'empoweringcommunities@gmail.com',
      firebaseProjectIdConfiguredExplicitly: Boolean(env.FIREBASE_PROJECT_ID),
      nominatedAdminEmailConfiguredExplicitly: Boolean(env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL),
      appOrigin: Boolean(env.APP_ORIGIN),
      usesSecureBuiltInDefaults: !env.FIREBASE_PROJECT_ID && !env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL,
      firebaseServiceAccountKeyRequired: false,
    },
    checkedAt: new Date().toISOString(),
  }, {
    headers: { 'cache-control': 'no-store' },
  });
};
