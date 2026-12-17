import { GET } from '@/app/api/(files)/pdf/file/[assetKey]/route';

import type { Route } from './+types/api-pdf-file';

/**
 * 다운로드 기록의 IP와 나라를 Cloudflare가 직접 넣는 헤더에서만 읽게 합니다.
 * 운영 코드는 Vercel 헤더를 먼저 보는데, Cloudflare에서는 방문자가 그 값을 마음대로 보낼 수 있습니다.
 */
export const loader = ({ params, request }: Route.LoaderArgs) => {
  const headers = new Headers(request.headers);
  ['x-forwarded-for', 'x-real-ip', 'x-vercel-ip-country'].forEach(name => headers.delete(name));

  return GET(new Request(request, { headers }), { params: Promise.resolve(params) });
};
