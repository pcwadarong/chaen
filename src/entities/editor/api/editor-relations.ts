import { inArray } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { tags, techStacks } from '@/shared/lib/db/schema';

import 'server-only';

/** 글은 태그, 프로젝트는 기술 스택을 연결합니다. 두 표 모두 id와 slug를 가집니다. */
const RELATION_TABLE = { article: tags, project: techStacks } as const;

/**
 * 편집기가 다루는 slug 목록을 저장용 id 목록으로 바꿉니다. 없는 slug는 빠집니다.
 *
 * @param contentType 글이면 태그, 프로젝트면 기술 스택에서 찾습니다.
 * @param slugs 편집기 입력값입니다. 앞뒤 공백을 지우고 소문자로 맞춘 뒤 중복을 뺍니다.
 * @returns 입력 순서를 지킨 id 목록입니다.
 */
export const getRelationIdsBySlugs = async ({
  contentType,
  slugs,
}: {
  contentType: 'article' | 'project';
  slugs: string[];
}): Promise<string[]> => {
  const normalizedSlugs = Array.from(
    new Set(slugs.map(slug => slug.trim().toLowerCase()).filter(slug => slug.length > 0)),
  );
  if (normalizedSlugs.length === 0) return [];

  const table = RELATION_TABLE[contentType];
  const rows = await getDb()
    .select({ id: table.id, slug: table.slug })
    .from(table)
    .where(inArray(table.slug, normalizedSlugs));
  const idBySlug = new Map(rows.map(row => [row.slug, row.id]));

  return normalizedSlugs.flatMap(slug => idBySlug.get(slug) ?? []);
};

/**
 * 저장된 id 목록을 편집기가 다루는 slug 목록으로 되돌립니다. 지워진 태그는 빠집니다.
 *
 * @param contentType 글이면 태그, 프로젝트면 기술 스택에서 찾습니다.
 * @param ids 초안이나 연결 표에 저장된 id 목록입니다.
 * @returns 입력 순서를 지킨 slug 목록입니다.
 */
export const getRelationSlugsByIds = async ({
  contentType,
  ids,
}: {
  contentType: 'article' | 'project';
  ids: string[];
}): Promise<string[]> => {
  if (ids.length === 0) return [];

  const table = RELATION_TABLE[contentType];
  const rows = await getDb()
    .select({ id: table.id, slug: table.slug })
    .from(table)
    .where(inArray(table.id, ids));
  const slugById = new Map(rows.map(row => [row.id, row.slug]));

  return ids.flatMap(id => slugById.get(id) ?? []);
};
