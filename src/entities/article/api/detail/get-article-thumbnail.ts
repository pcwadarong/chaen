import { and, eq, isNotNull, lte } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { articles } from '@/shared/lib/db/schema';

import 'server-only';

/** 본문이나 번역을 가져오지 않고 현재 공개 목록에 실릴 수 있는 글의 썸네일 주소만 조회합니다. */
export const getArticleThumbnail = async (id: string) => {
  const [row] = await getDb()
    .select({ url: articles.thumbnailUrl })
    .from(articles)
    .where(
      and(
        eq(articles.id, id),
        eq(articles.visibility, 'public'),
        isNotNull(articles.slug),
        lte(articles.publishAt, new Date().toISOString()),
      ),
    )
    .limit(1);
  return row?.url?.trim() || null;
};
