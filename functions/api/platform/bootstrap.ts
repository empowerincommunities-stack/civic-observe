import { bootstrapPlatformAdmin, platformOptions, type PlatformEnvironment } from '../../_shared/platform-api';

interface PagesContext {
  request: Request;
  env: PlatformEnvironment;
}

export const onRequestPost = ({ request, env }: PagesContext) =>
  bootstrapPlatformAdmin(request, env);

export const onRequestOptions = ({ request, env }: PagesContext) =>
  platformOptions(request, env);
