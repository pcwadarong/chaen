import { env } from 'cloudflare:workers';

import { createFileResponse } from '@/shared/lib/storage/r2-files';

import type { Route } from './+types/files';

/**
 * 이 컴퓨터에서 공개 파일을 내려 줍니다. 배포하면 R2 공개 주소(files.chaen.work)가 이 일을 맡아
 * 요청이 Worker까지 오지 않습니다. 키가 곧 주소 경로라 둘이 같은 파일을 가리킵니다.
 */
export const loader = async ({ params }: Route.LoaderArgs) => {
  const object = await env.FILES_PUBLIC.get(params['*'] ?? '');
  if (!object) return new Response(null, { status: 404 });

  return createFileResponse(object, { cacheControl: 'public, max-age=3600' });
};
