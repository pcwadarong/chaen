import { and, type Column, eq, lt, lte, or, type SQL } from 'drizzle-orm';

type PublishedContentCursor = {
  id: string;
  publishedAt: string;
};

/**
 * 지금 공개된 콘텐츠만 고르고, 커서가 있으면 그 뒤(`publish_at`, `id` 내림차순)부터 이어 읽는 조건을 만듭니다.
 * Supabase 시절 `buildReferencedPublicContentFilter`가 만들던 조건과 같습니다.
 *
 * @param columns - 발행 시각 열과 id 열
 * @param cursor - 직전 페이지 마지막 항목, 첫 페이지면 null
 * @param nowIsoString - 기준 시각(`toISOString()` 모양)
 * @returns `WHERE`에 넣을 조건
 */
export const publishedBeforeCursor = (
  { id, publishAt }: { id: Column; publishAt: Column },
  cursor: PublishedContentCursor | null,
  nowIsoString: string,
): SQL | undefined => {
  const published = lte(publishAt, nowIsoString);
  if (!cursor) return published;

  return and(
    published,
    or(
      lt(publishAt, cursor.publishedAt),
      and(eq(publishAt, cursor.publishedAt), lt(id, cursor.id)),
    ),
  );
};
