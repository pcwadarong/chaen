import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'use-intl';

import type { Article, ArticleListItem } from '@/entities/article/model/types';
import type { Project, ProjectArchivePage } from '@/entities/project/model/types';
import type { ReaderTarget } from '@/entities/scene/model/reader-target';
import type { AppLocale } from '@/i18n/routing';
import { articles, projects } from '@/shared/lib/query/query-keys';

/** 상세 화면에 필요한 데이터입니다. 원본 마크다운은 서버에서 HTML로 변환하고 중복 전송하지 않습니다. */
export type ReaderDocument =
  | {
      kind: 'articles';
      item: Article;
      html: string;
      tagLabels: string[];
      relatedArticles: ArticleListItem[];
    }
  | { kind: 'project'; item: Project; html: string; archivePage: ProjectArchivePage };

/** 내려갔거나 없는 글은 다시 시도해도 열리지 않아, 잠깐의 실패와 나눕니다. */
export class ReaderDocumentMissingError extends Error {}

/**
 * 창을 열 때 상세 화면에 필요한 본문과 정보를 가져옵니다.
 *
 * @param target 읽을 글이나 프로젝트입니다.
 * @returns React Query 조회 상태입니다.
 */
export const useReaderDocument = ({ kind, slug }: Exclude<ReaderTarget, { kind: 'resume' }>) => {
  const locale = useLocale() as AppLocale;

  return useQuery({
    queryKey: (kind === 'articles' ? articles : projects).reader(locale, slug),
    queryFn: async ({ signal }): Promise<ReaderDocument> => {
      const params = new URLSearchParams({ kind, locale, slug, v: '2' });
      const response = await fetch(`/api/reader?${params}`, { signal });
      if (response.status === 404) throw new ReaderDocumentMissingError('reader.missing');
      if (!response.ok) throw new Error('reader.loadFailed');

      return response.json() as Promise<ReaderDocument>;
    },
    retry: false,
    staleTime: 60_000,
  });
};
