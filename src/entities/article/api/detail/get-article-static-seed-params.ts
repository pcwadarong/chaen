import { and, desc, eq, isNotNull, lte } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { articles } from '@/shared/lib/db/schema';

type ArticleStaticSeedParam = {
  id: string;
};

/**
 * 배포할 때 미리 만들 아티클 상세의 slug를 모두 반환합니다.
 * 빠진 글은 첫 방문자가 페이지를 만드는 동안 로딩 표시 없이 기다립니다.
 */
export const getArticleStaticSeedParams = async (): Promise<ArticleStaticSeedParam[]> => {
  const rows = await getDb()
    .select({ slug: articles.slug })
    .from(articles)
    .where(
      and(
        eq(articles.visibility, 'public'),
        isNotNull(articles.slug),
        isNotNull(articles.publishAt),
        lte(articles.publishAt, new Date().toISOString()),
      ),
    )
    .orderBy(desc(articles.publishAt))
    .catch(() => []);

  return rows
    .map(item => item.slug?.trim() ?? '')
    .filter(Boolean)
    .map(id => ({ id }));
};
