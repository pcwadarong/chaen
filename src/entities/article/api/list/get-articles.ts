import { and, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import { ARTICLES_CACHE_TAG } from '@/entities/article/model/cache-tags';
import type { ArticleListItem, ArticleListPage } from '@/entities/article/model/types';
import { getRelatedEntityIdsByTagId, getTagIdBySlug } from '@/entities/tag/api/query-tags';
import { dedupeById } from '@/shared/lib/array/dedupe-by-id';
import { resolvePublicContentPublishedAt } from '@/shared/lib/content/public-content';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { publishedBeforeCursor } from '@/shared/lib/db/public-content';
import { articles, articleTranslations } from '@/shared/lib/db/schema';
import {
  buildContentLocaleFallbackChain,
  pickPreferredLocaleValue,
} from '@/shared/lib/i18n/content-locale-fallback';
import {
  buildPublishedAtIdPage,
  parseKeysetLimit,
  parsePublishedAtIdCursor,
} from '@/shared/lib/pagination/keyset-pagination';

import 'server-only';

type GetArticlesOptions = {
  cursor?: string | null;
  limit?: number;
  locale: string;
  query?: string | null;
  tag?: string | null;
};

type GetResolvedArticlesFirstPageOptions = Omit<GetArticlesOptions, 'cursor'>;

export type ResolvedArticleListPage = {
  page: ArticleListPage;
  resolvedLocale: string;
};

type ArticleSearchCursor = {
  id: string;
  publishedAt: string;
  rank: number;
};

type ArticleSearchRow = ArticleListItem & {
  search_rank: number;
  total_count: number;
};

type ArticlePublicBaseRow = Pick<ArticleListItem, 'id' | 'publish_at' | 'slug' | 'thumbnail_url'>;

type ArticleListTranslationSummaryRow = Pick<ArticleListItem, 'description' | 'title'> & {
  article_id: string;
  locale: string;
};

/**
 * 아티클 검색어를 정규화합니다.
 *
 * 캐시 키와 검색 조건이 같은 문자열을 바라보도록 trim만 수행합니다.
 */
const normalizeSearchQuery = (query?: string | null) => query?.trim() ?? '';

/**
 * 태그 필터를 slug 기준으로 정규화합니다.
 */
const normalizeArticleTag = (tag?: string | null) => (tag?.trim() ? tag.trim().toLowerCase() : '');

/**
 * LIKE 패턴에서 와일드카드로 해석되는 문자를 이스케이프합니다. `ESCAPE '\\'`와 함께 씁니다.
 */
const escapeLikePattern = (value: string) =>
  value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');

/**
 * 검색어를 FTS5 구문 하나로 감쌉니다. 따옴표 안에서는 연산자가 글자로 취급됩니다.
 */
const toFtsPhrase = (value: string) => `"${value.replaceAll('"', '""')}"`;

/** trigram 색인은 세 글자보다 짧은 검색어를 찾지 못합니다. 이보다 짧으면 LIKE로 찾습니다. */
const FTS_MIN_QUERY_LENGTH = 3;

/**
 * 검색 결과용 rank + publish_at + id cursor를 URL에 안전한 문자열로 직렬화합니다.
 */
const serializeArticleSearchCursor = ({ id, publishedAt, rank }: ArticleSearchCursor): string =>
  Buffer.from(JSON.stringify({ id, publishedAt, rank }), 'utf-8').toString('base64url');

/**
 * 검색 결과용 keyset cursor를 rank + publish_at + id 조합으로 복원합니다.
 */
const parseArticleSearchCursor = (cursor?: string | null): ArticleSearchCursor | null => {
  if (!cursor) return null;

  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf-8');
    const parsed = JSON.parse(decoded) as Partial<ArticleSearchCursor>;

    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.publishedAt !== 'string' ||
      typeof parsed.rank !== 'number'
    ) {
      return null;
    }

    return {
      id: parsed.id,
      publishedAt: parsed.publishedAt,
      rank: parsed.rank,
    };
  } catch {
    return null;
  }
};

/**
 * 공개 아티클 base row를 `publish_at + id` 기준으로 조회합니다.
 */
const fetchPublicArticleBaseRows = async ({
  articleIds,
  cursor,
  pageSize,
}: {
  articleIds?: string[];
  cursor: string | null | undefined;
  pageSize: number;
}): Promise<ArticlePublicBaseRow[]> =>
  getDb()
    .select({
      id: articles.id,
      publish_at: articles.publishAt,
      slug: articles.slug,
      thumbnail_url: articles.thumbnailUrl,
    })
    .from(articles)
    .where(
      and(
        isNotNull(articles.publishAt),
        isNotNull(articles.slug),
        eq(articles.visibility, 'public'),
        publishedBeforeCursor(
          { id: articles.id, publishAt: articles.publishAt },
          parsePublishedAtIdCursor(cursor),
          new Date().toISOString(),
        ),
        articleIds?.length ? inArray(articles.id, articleIds) : undefined,
      ),
    )
    .orderBy(desc(articles.publishAt), desc(articles.id))
    .limit(pageSize + 1) as Promise<ArticlePublicBaseRow[]>;

/**
 * 공개 아티클 id 집합에 대해 locale fallback 후보 번역을 한 번에 조회합니다.
 */
const fetchArticleTranslationsByIds = async (
  articleIds: string[],
  localeFallbackChain: string[],
): Promise<ArticleListTranslationSummaryRow[]> => {
  if (articleIds.length === 0) return [];

  return getDb()
    .select({
      article_id: articleTranslations.articleId,
      description: articleTranslations.description,
      locale: articleTranslations.locale,
      title: articleTranslations.title,
    })
    .from(articleTranslations)
    .where(
      and(
        inArray(articleTranslations.articleId, articleIds),
        inArray(articleTranslations.locale, asContentLocales(localeFallbackChain)),
      ),
    );
};

/**
 * base row 순서를 유지하면서 각 아티클에 가장 적합한 locale 번역을 결합합니다.
 */
const resolveArticleItemsWithLocaleFallback = async (
  baseRows: ArticlePublicBaseRow[],
  locale: string,
): Promise<ArticleListItem[]> => {
  if (baseRows.length === 0) return [];

  const localeFallbackChain = buildContentLocaleFallbackChain(locale);
  const translations = await fetchArticleTranslationsByIds(
    baseRows.map(row => row.id),
    localeFallbackChain,
  );

  const translationsByArticleId = new Map<string, ArticleListTranslationSummaryRow[]>();
  translations.forEach(row => {
    const rows = translationsByArticleId.get(row.article_id) ?? [];
    rows.push(row);
    translationsByArticleId.set(row.article_id, rows);
  });

  return baseRows.map(baseRow => {
    const translationRows = translationsByArticleId.get(baseRow.id) ?? [];
    const preferredTranslation = pickPreferredLocaleValue({
      locales: localeFallbackChain,
      resolveLocale: row => row.locale,
      rows: translationRows,
    });

    if (!preferredTranslation) {
      throw new Error(
        `[articles] 조회 가능한 번역이 없습니다. articleId=${baseRow.id} locales=${localeFallbackChain.join('>')}`,
      );
    }

    return {
      description: preferredTranslation.description,
      id: baseRow.id,
      publish_at: baseRow.publish_at,
      slug: baseRow.slug,
      thumbnail_url: baseRow.thumbnail_url,
      title: preferredTranslation.title,
    };
  });
};

/**
 * 공개 base row를 keyset 페이지 계산용 shape로 정규화합니다.
 *
 * 공개 목록은 `publish_at IS NOT NULL` 조건으로 조회하므로 여기서는 string으로 고정합니다.
 */
const toPublishedArticlePageRows = (
  rows: ArticlePublicBaseRow[],
): Array<ArticlePublicBaseRow & { publishedAt: string }> =>
  rows.map(row => ({
    ...row,
    publishedAt: row.publish_at ?? '',
  }));

/**
 * 공개 아티클 기본 목록을 base row + locale fallback 번역으로 조회합니다.
 */
const fetchArticlesByLocaleFallback = async (
  locale: string,
  cursor: string | null | undefined,
  pageSize: number,
  articleIds?: string[],
): Promise<ArticleListPage> => {
  const baseRows = await fetchPublicArticleBaseRows({
    articleIds,
    cursor,
    pageSize,
  });

  const page = buildPublishedAtIdPage({
    limit: pageSize,
    rows: toPublishedArticlePageRows(baseRows),
  });

  return {
    items: dedupeById(
      await resolveArticleItemsWithLocaleFallback(
        page.items.map(({ id, publish_at, slug, thumbnail_url }) => ({
          id,
          publish_at,
          slug,
          thumbnail_url,
        })),
        locale,
      ),
    ),
    nextCursor: page.nextCursor,
    totalCount: null,
  };
};

/**
 * 태그 relation table을 기준으로 현재 locale 번역 목록을 조회합니다.
 *
 * 태그 필터는 검색을 거치지 않고, relation 조회 후 content 목록을 조합합니다.
 */
const fetchArticlesByTagAndLocale = async (
  locale: string,
  tag: string,
  cursor: string | null | undefined,
  pageSize: number,
): Promise<ArticleListPage> => {
  const resolvedTagId = await getTagIdBySlug(tag);

  if (!resolvedTagId.data) return { items: [], nextCursor: null, totalCount: null };

  const articleIdsByTag = await getRelatedEntityIdsByTagId({
    entityColumn: 'article_id',
    relationTable: 'article_tags',
    tagId: resolvedTagId.data,
  });

  if (articleIdsByTag.data.length === 0) return { items: [], nextCursor: null, totalCount: null };

  return fetchArticlesByLocaleFallback(locale, cursor, pageSize, articleIdsByTag.data);
};

/**
 * 검색 결과를 rank + publish_at + id keyset 페이지 형태로 변환합니다.
 *
 * 각 행에 같은 `total_count`가 들어 있어 첫 행의 값을 씁니다.
 */
const toSearchArticlesPage = (rows: ArticleSearchRow[], pageSize: number): ArticleListPage => {
  const totalCount = rows[0]?.total_count ?? 0;
  const hasMore = rows.length > pageSize;
  const items = rows.slice(0, pageSize);
  const lastItem = items.at(-1);

  return {
    items: items.map(({ search_rank: _rank, total_count: _totalCount, ...article }) => article),
    nextCursor:
      hasMore && lastItem
        ? serializeArticleSearchCursor({
            id: lastItem.id,
            publishedAt: resolvePublicContentPublishedAt(lastItem),
            rank: lastItem.search_rank,
          })
        : null,
    totalCount,
  };
};

/**
 * 공개 아티클 번역을 검색합니다. Supabase의 `search_article_translations` 함수를 옮긴 것입니다.
 *
 * - 본문 색인(FTS5 trigram)에 맞거나 제목에 검색어가 들어 있으면 후보가 됩니다.
 *   두 글자 이하는 색인을 못 써서 제목, 설명, 본문을 부분 일치로 찾습니다.
 * - 한 글에서 여러 번역이 맞으면 언어 대체 순서가 가장 앞선 번역 하나만 남깁니다.
 * - 점수는 제목 10, 설명 5, 본문 1 가중치의 bm25를 뒤집은 값이라 클수록 잘 맞습니다. 제목만 맞으면 0입니다.
 */
const fetchSearchArticles = async (
  query: string,
  locale: string,
  cursor: string | null | undefined,
  pageSize: number,
): Promise<ArticleListPage> => {
  const parsedCursor = parseArticleSearchCursor(cursor);
  const localeChain = buildContentLocaleFallbackChain(locale);
  const nowIsoString = new Date().toISOString();
  const useFts = [...query].length >= FTS_MIN_QUERY_LENGTH;

  const localeOrder = sql.join(
    localeChain.map((chainLocale, index) => sql`when ${chainLocale} then ${index}`),
    sql` `,
  );
  const ftsMatches = useFts
    ? sql`select article_id, locale, -bm25(article_translations_fts, 0, 0, 10, 5, 1) as rank
        from article_translations_fts where article_translations_fts match ${toFtsPhrase(query)}`
    : sql`select null as article_id, null as locale, 0 as rank where 0`;
  const likePattern = `%${escapeLikePattern(query)}%`;
  // 짧은 검색어는 색인을 못 쓰니 설명과 본문까지 부분 일치로 찾습니다. 글이 수십 개라 전체를 훑어도 가볍습니다.
  const textMatch = useFts
    ? sql`t.title like ${likePattern} escape '\\'`
    : sql`(t.title like ${likePattern} escape '\\'
        or t.description like ${likePattern} escape '\\'
        or t.content like ${likePattern} escape '\\')`;
  const cursorCondition = parsedCursor
    ? sql`and (rank < ${parsedCursor.rank}
        or (rank = ${parsedCursor.rank} and publish_at < ${parsedCursor.publishedAt})
        or (rank = ${parsedCursor.rank} and publish_at = ${parsedCursor.publishedAt} and id < ${parsedCursor.id}))`
    : sql``;

  const rows = await getDb().all<ArticleSearchRow>(sql`
    with fts as (${ftsMatches}),
    candidates as (
      select
        t.article_id as id, t.title, t.description, a.thumbnail_url, a.publish_at, a.slug,
        coalesce(fts.rank, 0) as rank,
        row_number() over (
          partition by t.article_id
          order by case t.locale ${localeOrder} else ${localeChain.length} end
        ) as locale_rank
      from article_translations t
      join articles a on a.id = t.article_id
      left join fts on fts.article_id = t.article_id and fts.locale = t.locale
      where t.locale in (${sql.join(
        localeChain.map(chainLocale => sql`${chainLocale}`),
        sql`, `,
      )})
        and a.visibility = 'public'
        and a.publish_at is not null
        and a.slug is not null
        and a.publish_at <= ${nowIsoString}
        and (fts.article_id is not null or ${textMatch})
    ),
    ranked as (select * from candidates where locale_rank = 1)
    select id, title, description, thumbnail_url, publish_at, slug,
      rank as search_rank, count(*) over () as total_count
    from ranked
    where 1 ${cursorCondition}
    order by rank desc, publish_at desc, id desc
    limit ${pageSize + 1}
  `);

  return toSearchArticlesPage(rows, pageSize);
};

/**
 * 아티클 목록 조회 결과를 `use cache`로 캐시합니다.
 */
const readCachedArticles = async (input: {
  cursor: string | null | undefined;
  normalizedLocale: string;
  normalizedQuery: string;
  normalizedTag: string;
  pageSize: number;
}): Promise<ArticleListPage> => {
  'use cache';

  cacheTag(ARTICLES_CACHE_TAG);
  // 예약 발행(publish_at) 글이 태그 무효화 없이도 TTL로 노출되도록 함.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  if (input.normalizedQuery) {
    return fetchSearchArticles(
      input.normalizedQuery,
      input.normalizedLocale,
      input.cursor,
      input.pageSize,
    );
  }

  if (input.normalizedTag) {
    return fetchArticlesByTagAndLocale(
      input.normalizedLocale,
      input.normalizedTag,
      input.cursor,
      input.pageSize,
    );
  }

  return fetchArticlesByLocaleFallback(input.normalizedLocale, input.cursor, input.pageSize);
};

/**
 * 첫 페이지의 실제 렌더링 locale을 포함해 아티클 목록을 조회합니다.
 *
 * 검색/태그 목록을 포함해 현재 요청 locale을 그대로 유지합니다.
 */
const readCachedResolvedArticlesFirstPage = async (input: {
  normalizedLocale: string;
  normalizedQuery: string;
  normalizedTag: string;
  pageSize: number;
}): Promise<ResolvedArticleListPage> => {
  'use cache';

  cacheTag(ARTICLES_CACHE_TAG);
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  if (input.normalizedQuery) {
    return {
      page: await fetchSearchArticles(
        input.normalizedQuery,
        input.normalizedLocale,
        null,
        input.pageSize,
      ),
      resolvedLocale: input.normalizedLocale,
    };
  }

  if (input.normalizedTag) {
    return {
      page: await fetchArticlesByTagAndLocale(
        input.normalizedLocale,
        input.normalizedTag,
        null,
        input.pageSize,
      ),
      resolvedLocale: input.normalizedLocale,
    };
  }

  return {
    page: await fetchArticlesByLocaleFallback(input.normalizedLocale, null, input.pageSize),
    resolvedLocale: input.normalizedLocale,
  };
};

/**
 * 첫 페이지의 실제 렌더링 locale과 함께 아티클 목록을 조회합니다.
 */
export const getResolvedArticlesFirstPage = async ({
  limit,
  locale,
  query,
  tag,
}: GetResolvedArticlesFirstPageOptions): Promise<ResolvedArticleListPage> => {
  const normalizedLocale = locale.toLowerCase();
  const normalizedQuery = normalizeSearchQuery(query);
  const normalizedTag = normalizedQuery ? '' : normalizeArticleTag(tag);
  const pageSize = parseKeysetLimit(limit);

  return readCachedResolvedArticlesFirstPage({
    normalizedLocale,
    normalizedQuery,
    normalizedTag,
    pageSize,
  });
};

/**
 * 아티클 목록을 keyset cursor 기반 페이지 단위로 조회합니다.
 *
 * - 비검색 목록은 `publish_at + id` 기준 keyset pagination을 사용합니다.
 * - 검색 목록은 `rank + publish_at + id` 기준 keyset pagination을 사용합니다.
 * - 비검색 목록은 각 row마다 요청 locale -> `ko` -> `en` -> `ja` -> `fr` 순으로 번역을 채웁니다.
 * - 반환 shape는 검색 여부와 상관없이 `items/nextCursor/totalCount`로 고정합니다.
 */
export const getArticles = async ({
  cursor,
  limit,
  locale,
  query,
  tag,
}: GetArticlesOptions): Promise<ArticleListPage> => {
  const normalizedLocale = locale.toLowerCase();
  const normalizedQuery = normalizeSearchQuery(query);
  const normalizedTag = normalizedQuery ? '' : normalizeArticleTag(tag);
  const pageSize = parseKeysetLimit(limit);
  const isFirstPage = !cursor;

  if (isFirstPage) {
    return (
      await getResolvedArticlesFirstPage({
        limit: pageSize,
        locale: normalizedLocale,
        query: normalizedQuery,
        tag: normalizedTag,
      })
    ).page;
  }

  return readCachedArticles({
    cursor,
    normalizedLocale,
    normalizedQuery,
    normalizedTag,
    pageSize,
  });
};
