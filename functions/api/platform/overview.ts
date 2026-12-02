import { getPlatformOverview, platformOptions, type PlatformEnvironment } from '../../_shared/platform-api';

interface PagesContext {
  request: Request;
  env: PlatformEnvironment;
}

export const onRequestGet = ({ request, env }: PagesContext) =>
  getPlatformOverview(request, env);

export const onRequestOptions = ({ request, env }: PagesContext) =>
  platformOptions(request, env);
