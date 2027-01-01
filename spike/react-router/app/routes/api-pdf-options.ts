import { isPdfFileDownloadSource } from '@/entities/pdf-file/model/types';
import { getDownloadableDocuments } from '@/features/document-access/api/get-downloadable-documents';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { runJsonRoute } from '@/shared/lib/http/run-json-route';

import type { Route } from './+types/api-pdf-options';

/**
 * 지금 방문자가 받을 수 있는 이력서와 포트폴리오를 JSON으로 반환합니다. 권한이 없으면 빈 목록입니다.
 * 이력서 HTML은 모두에게 같은 것을 캐시해 주므로, 사람마다 다른 권한은 이 주소로 따로 묻습니다.
 */
export const loader = async ({ request }: Route.LoaderArgs) => {
  const source = new URL(request.url).searchParams.get('source');
  if (source && !isPdfFileDownloadSource(source)) {
    return createApiErrorResponse('Invalid PDF download source', 400);
  }

  return runJsonRoute({
    action: async () =>
      Response.json(
        await getDownloadableDocuments(source && isPdfFileDownloadSource(source) ? source : null),
        { headers: { 'Cache-Control': 'private, no-store' } },
      ),
    errorMessage: 'Failed to load PDF download options',
  });
};
