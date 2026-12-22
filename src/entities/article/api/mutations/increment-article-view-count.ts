import { eq, sql } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { articles } from '@/shared/lib/db/schema';

import 'server-only';

/**
 * 아티클 조회수를 1 증가시키고 바뀐 값을 반환합니다.
 * 읽고 더해서 쓰지 않고 한 문장으로 올려, 동시에 들어온 요청이 서로 덮지 않습니다.
 *
 * @param articleId - 조회수를 올릴 아티클 id
 * @returns 증가한 뒤의 조회수
 */
export const incrementArticleViewCount = async (articleId: string): Promise<number> => {
  const row = await getDb()
    .update(articles)
    .set({ viewCount: sql`${articles.viewCount} + 1` })
    .where(eq(articles.id, articleId))
    .returning({ viewCount: articles.viewCount })
    .get();

  if (!row) throw new Error('articles item not found');

  return row.viewCount;
};
