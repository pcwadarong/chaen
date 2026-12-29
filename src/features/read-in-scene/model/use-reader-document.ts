import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';

import type { ReaderTarget } from '@/entities/scene/model/reader-target';
import type { AppLocale } from '@/i18n/routing';
import { articles, projects } from '@/shared/lib/query/query-keys';

/** 창에서 읽는 글이나 프로젝트입니다. */
export type ReaderDocument = {
  /** 글은 게시일, 프로젝트는 기간입니다. */
  date: string | null;
  /** 서버가 만들어 둔 본문 HTML입니다. */
  html: string;
  id: string;
  title: string;
};

/** 내려갔거나 없는 글은 다시 시도해도 열리지 않아, 잠깐의 실패와 나눕니다. */
export class ReaderDocumentMissingError extends Error {}

/**
 * 창에서 읽을 제목, 날짜, 본문을 가져옵니다.
 *
 * @param target 읽을 글이나 프로젝트입니다.
 * @returns React Query 조회 상태입니다.
 */
export const useReaderDocument = ({ kind, slug }: Exclude<ReaderTarget, { kind: 'resume' }>) => {
  const locale = useLocale() as AppLocale;

  return useQuery({
    queryKey: (kind === 'articles' ? articles : projects).reader(locale, slug),
    queryFn: async ({ signal }): Promise<ReaderDocument> => {
      const params = new URLSearchParams({ kind, locale, slug });
      const response = await fetch(`/api/reader?${params}`, { signal });
      if (response.status === 404) throw new ReaderDocumentMissingError('reader.missing');
      if (!response.ok) throw new Error('reader.loadFailed');

      return response.json() as Promise<ReaderDocument>;
    },
    retry: false,
    staleTime: 60_000,
  });
};
