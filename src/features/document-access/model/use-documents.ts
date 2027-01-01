import { useQuery } from '@tanstack/react-query';

import type { DocumentSource, DownloadableDocument } from '@/features/document-access/model/types';
import { pdf } from '@/shared/lib/query/query-keys';

const DOCUMENTS_STALE_TIME = 5 * 60_000;
const NO_DOCUMENTS: DownloadableDocument[] = [];

/**
 * 지금 방문자가 받을 수 있는 이력서와 포트폴리오를 묻습니다.
 *
 * @param source 받기 버튼이 있는 화면입니다.
 * @returns 받을 수 있는 문서와 묻는 상태입니다. 묻는 동안과 묻지 못했을 때의 문서는 빈 목록입니다.
 */
export const useDocuments = (source: DocumentSource) => {
  const { data, isPending, refetch } = useQuery({
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/pdf/options${source ? `?source=${source}` : ''}`, {
        signal,
      });
      if (!response.ok) throw new Error(`Failed to load documents: ${response.status}`);

      return (await response.json()) as DownloadableDocument[];
    },
    queryKey: pdf.options(source),
    staleTime: DOCUMENTS_STALE_TIME,
  });

  return { documents: data ?? NO_DOCUMENTS, isPending, refetch };
};
