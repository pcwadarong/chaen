import type { ReaderDocument } from '@/features/read-in-scene/model/use-reader-document';
import { messagesByLocale } from '@/i18n/messages';
import { isValidLocale } from '@/i18n/routing';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import {
  getArticleDetailRelatedArticlesData,
  getArticleDetailShellData,
  getArticleTagLabels,
} from '@/views/articles/model/get-article-detail-page-data';
import {
  getProjectDetailArchivePageData,
  getProjectDetailShellData,
} from '@/views/project/model/get-project-detail-page-data';

import { getBodyHtml } from '../stored-body.server';

import type { Route } from './+types/api-reader';

const CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';

/** 원문 페이지와 같은 공개 자료로 상세 본문을 만들고, 왼쪽 목록에만 쓰는 자료는 보내지 않습니다. */
export const loader = async ({ request }: Route.LoaderArgs) => {
  const query = new URL(request.url).searchParams;
  const kind = query.get('kind');
  const locale = query.get('locale') ?? '';
  const slug = query.get('slug')?.trim();
  if (!isValidLocale(locale) || !slug || (kind !== 'articles' && kind !== 'project')) {
    return createApiErrorResponse('Invalid reader request', 400);
  }

  try {
    const copy = messagesByLocale[locale];
    let document: ReaderDocument;
    if (kind === 'articles') {
      const { item, resolvedLocale } = await getArticleDetailShellData({
        articleSlug: slug,
        locale,
      });
      if (!item?.publish_at) return createApiErrorResponse('Not found', 404);
      const [html, tagLabels, relatedArticles] = await Promise.all([
        getBodyHtml({ emptyText: copy.ArticleDetail.emptyContent, locale, markdown: item.content }),
        getArticleTagLabels({ item, locale }),
        getArticleDetailRelatedArticlesData({
          articleId: item.id,
          locale: resolvedLocale ?? locale,
        }),
      ]);
      document = { kind, html, item: { ...item, content: null }, tagLabels, relatedArticles };
    } else {
      const { item, resolvedLocale } = await getProjectDetailShellData({
        projectSlug: slug,
        locale,
      });
      if (!item?.publish_at) return createApiErrorResponse('Not found', 404);
      const [html, archive] = await Promise.all([
        getBodyHtml({ emptyText: copy.ProjectDetail.emptyContent, locale, markdown: item.content }),
        getProjectDetailArchivePageData({ item, locale: resolvedLocale ?? locale }),
      ]);
      // 하단 이전·다음 링크에 쓸 세 항목만 남깁니다.
      const index = archive.items.findIndex(entry => entry.id === item.id);
      const items = index < 0 ? [] : archive.items.slice(Math.max(0, index - 1), index + 2);
      document = {
        kind,
        html,
        item: { ...item, content: null },
        archivePage: { items, nextCursor: null },
      };
    }
    return Response.json(document, { headers: { 'Cache-Control': CACHE_CONTROL } });
  } catch (error) {
    console.error('[reader] 본문을 읽지 못했습니다.', error);
    return createApiErrorResponse('Failed to load the document', 500);
  }
};
