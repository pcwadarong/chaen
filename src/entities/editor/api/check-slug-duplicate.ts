import { and, eq, ne } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { articles, projects } from '@/shared/lib/db/schema';

import 'server-only';

/**
 * `schemaMissing`은 Supabase 시절 표가 없을 때를 알리던 값입니다.
 * D1 표는 이 앱의 migration이 만들어 항상 false지만, slug 확인 API의 응답 계약을 지키려고 남깁니다.
 */
type CheckContentSlugDuplicateResult = {
  data: {
    duplicate: boolean;
    source: 'articles' | 'projects' | null;
  };
  schemaMissing: boolean;
};

const SLUG_TABLES = { articles, projects } as const;

/**
 * 단일 content 테이블에서 slug 중복 여부를 확인합니다.
 *
 * @param table 확인할 표 이름입니다.
 * @param slug 정규화한 slug입니다.
 * @param excludeId 수정 중인 자기 자신은 중복으로 치지 않도록 뺄 id입니다.
 * @returns 같은 slug를 쓰는 다른 행이 있으면 true입니다.
 */
const checkSlugInTable = async (
  table: keyof typeof SLUG_TABLES,
  slug: string,
  excludeId?: string | null,
): Promise<boolean> => {
  const target = SLUG_TABLES[table];
  const row = await getDb()
    .select({ id: target.id })
    .from(target)
    .where(excludeId ? and(eq(target.slug, slug), ne(target.id, excludeId)) : eq(target.slug, slug))
    .limit(1)
    .get();

  return row !== undefined;
};

/**
 * article/project content slug가 이미 사용 중인지 확인합니다.
 *
 * @param slug 사용자가 입력한 slug입니다. 앞뒤 공백을 지우고 소문자로 비교합니다.
 * @param options type을 주면 그 표만, 없으면 두 표를 모두 봅니다.
 * @returns 중복 여부와 겹친 표 이름입니다.
 */
export const checkSlugDuplicate = async (
  slug: string,
  options: {
    excludeId?: string | null;
    type?: 'article' | 'project';
  } = {},
): Promise<CheckContentSlugDuplicateResult> => {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) {
    return { data: { duplicate: false, source: null }, schemaMissing: false };
  }

  if (options.type) {
    const table = options.type === 'article' ? 'articles' : 'projects';
    const duplicate = await checkSlugInTable(table, normalizedSlug, options.excludeId);

    return { data: { duplicate, source: duplicate ? table : null }, schemaMissing: false };
  }

  const [articleDuplicate, projectDuplicate] = await Promise.all([
    checkSlugInTable('articles', normalizedSlug, options.excludeId),
    checkSlugInTable('projects', normalizedSlug, options.excludeId),
  ]);

  return {
    data: {
      duplicate: articleDuplicate || projectDuplicate,
      source: articleDuplicate ? 'articles' : projectDuplicate ? 'projects' : null,
    },
    schemaMissing: false,
  };
};
