import { asc, desc, inArray, sql } from 'drizzle-orm';

import type { AdminArticleListItem } from '@/entities/article/model/types';
import { getDb } from '@/shared/lib/db/client';
import { articles, articleTranslations } from '@/shared/lib/db/schema';

import 'server-only';

/**
 * 관리자 아티클 목록/지표용 행을 정렬 기준에 맞춰 조회하고 제목을 붙입니다.
 * 제목은 한국어를 우선으로 쓰고, 없으면 조회된 첫 번역을 씁니다.
 *
 * @param limit 가져올 최대 개수입니다.
 * @param sortBy 최근 발행 순(`publish_at`) 또는 조회수 순(`view_count`)입니다.
 * @returns 제목이 붙은 목록입니다. 번역이 하나도 없는 글이 있으면 예외를 던집니다.
 */
const fetchAdminArticles = async ({
  limit,
  sortBy,
}: {
  limit: number;
  sortBy: 'publish_at' | 'view_count';
}): Promise<AdminArticleListItem[]> => {
  const db = getDb();
  // 발행일이 없는 글은 Postgres의 `nulls last`처럼 뒤로 보냅니다. SQLite는 NULL을 가장 작은 값으로 칩니다.
  const publishAtNullsLast = [asc(sql`${articles.publishAt} IS NULL`), desc(articles.publishAt)];
  const rows = await db
    .select({
      created_at: articles.createdAt,
      id: articles.id,
      publish_at: articles.publishAt,
      slug: articles.slug,
      thumbnail_url: articles.thumbnailUrl,
      updated_at: articles.updatedAt,
      view_count: articles.viewCount,
      visibility: articles.visibility,
    })
    .from(articles)
    .orderBy(
      ...(sortBy === 'publish_at'
        ? [...publishAtNullsLast, desc(articles.createdAt)]
        : [desc(articles.viewCount), ...publishAtNullsLast]),
    )
    .limit(limit);

  if (rows.length === 0) return [];

  // 제목만 함께 받습니다. 본문도 같은 테이블에 있어 필요한 열을 적습니다.
  const translations = await db
    .select({
      articleId: articleTranslations.articleId,
      locale: articleTranslations.locale,
      title: articleTranslations.title,
    })
    .from(articleTranslations)
    .where(
      inArray(
        articleTranslations.articleId,
        rows.map(row => row.id),
      ),
    );
  const titleByArticleId = new Map<string, string>();
  translations.forEach(({ articleId, locale, title }) => {
    if (locale === 'ko' || !titleByArticleId.has(articleId)) titleByArticleId.set(articleId, title);
  });

  return rows.map(row => {
    const title = titleByArticleId.get(row.id);
    if (title === undefined) {
      throw new Error(`[admin-articles] 조회 가능한 번역이 없습니다. articleId=${row.id}`);
    }

    return { ...row, title };
  });
};

/**
 * 관리자 콘텐츠 화면에 사용할 아티클 목록을 최근 발행 순으로 조회합니다.
 *
 * @param limit 가져올 최대 개수입니다. 기본 50개입니다.
 * @returns 제목이 붙은 아티클 목록입니다.
 */
export const getAdminArticles = async ({
  limit = 50,
}: {
  limit?: number;
} = {}): Promise<AdminArticleListItem[]> => fetchAdminArticles({ limit, sortBy: 'publish_at' });

/**
 * 관리자 분석 화면에 사용할 인기 아티클 Top N을 조회합니다.
 *
 * @param limit 가져올 최대 개수입니다. 기본 5개입니다.
 * @returns 조회수가 높은 순서의 아티클 목록입니다.
 */
export const getAdminTopArticles = async ({
  limit = 5,
}: {
  limit?: number;
} = {}): Promise<AdminArticleListItem[]> => fetchAdminArticles({ limit, sortBy: 'view_count' });
