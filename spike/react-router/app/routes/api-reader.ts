import { formatProjectPeriod } from '@/entities/project/model/format-project-period';
import type { ReaderDocument } from '@/features/read-in-scene/model/use-reader-document';
import { messagesByLocale } from '@/i18n/messages';
import { isValidLocale } from '@/i18n/routing';
import { resolvePublicContentPublishedAt } from '@/shared/lib/content/public-content';
import { formatYearMonthDay } from '@/shared/lib/date/format-year-month-day';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { getArticleDetailShellData } from '@/views/articles/model/get-article-detail-page-data';
import { getProjectDetailShellData } from '@/views/project/model/get-project-detail-page-data';

import { getBodyHtml } from '../stored-body.server';

import type { Route } from './+types/api-reader';

const CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';

/** 3D 위의 창에서 읽을 제목, 날짜, 본문만 보냅니다. 공개된 글만 나가는 조건은 글 화면과 같습니다. */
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
    const isArticle = kind === 'articles';
    const { item } = isArticle
      ? await getArticleDetailShellData({ articleSlug: slug, locale })
      : await getProjectDetailShellData({ locale, projectSlug: slug });
    if (!item?.publish_at) return createApiErrorResponse('Not found', 404);

    const document: ReaderDocument = {
      date:
        'period_start' in item
          ? formatProjectPeriod(item, locale, copy.ProjectDetail.ongoing)
          : formatYearMonthDay(resolvePublicContentPublishedAt(item)),
      html: await getBodyHtml({
        emptyText: (isArticle ? copy.ArticleDetail : copy.ProjectDetail).emptyContent,
        locale,
        markdown: item.content,
      }),
      id: item.id,
      title: item.title,
    };

    return Response.json(document, { headers: { 'Cache-Control': CACHE_CONTROL } });
  } catch (error) {
    console.error('[reader] 본문을 읽지 못했습니다.', error);

    return createApiErrorResponse('Failed to load the document', 500);
  }
};
