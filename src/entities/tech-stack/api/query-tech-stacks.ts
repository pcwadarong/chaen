import type { SupabaseClient } from '@supabase/supabase-js';
import { eq, inArray } from 'drizzle-orm';

import type { TechStack } from '@/entities/tech-stack/model/types';
import { TECH_STACK_CATEGORY_ORDER } from '@/entities/tech-stack/model/types';
import { getDb } from '@/shared/lib/db/client';
import { projectTechStacks, techStacks } from '@/shared/lib/db/schema';

import 'server-only';

const sortTechStacks = (items: TechStack[]) =>
  [...items].sort((left, right) => {
    const categoryGap =
      TECH_STACK_CATEGORY_ORDER.indexOf(left.category) -
      TECH_STACK_CATEGORY_ORDER.indexOf(right.category);

    if (categoryGap !== 0) {
      return categoryGap;
    }

    return left.name.localeCompare(right.name);
  });

/**
 * 전체 기술 스택 풀을 카테고리/이름 기준으로 반환합니다.
 */
export const getAllTechStacks = async (): Promise<TechStack[]> => {
  const rows = await getDb()
    .select({
      category: techStacks.category,
      id: techStacks.id,
      name: techStacks.name,
      slug: techStacks.slug,
    })
    .from(techStacks);

  return sortTechStacks(rows);
};

/**
 * slug 배열을 기술 스택 id 배열로 변환합니다.
 */
export const getTechStackIdsBySlugs = async ({
  slugs,
  supabase,
}: {
  slugs: string[];
  supabase: SupabaseClient;
}): Promise<string[]> => {
  const normalizedSlugs = Array.from(
    new Set(slugs.map(slug => slug.trim().toLowerCase()).filter(slug => slug.length > 0)),
  );

  if (normalizedSlugs.length === 0) return [];

  const { data, error } = await supabase
    .from('tech_stacks')
    .select('id,slug')
    .in('slug', normalizedSlugs);

  if (error) {
    throw new Error(`[tech-stacks] slug 조회 실패: ${error.message}`);
  }

  const techStackIdBySlug = new Map(
    (data ?? []).map(row => [(row as { slug: string }).slug, (row as { id: string }).id]),
  );

  return normalizedSlugs
    .map(slug => techStackIdBySlug.get(slug))
    .filter((id): id is string => typeof id === 'string');
};

/**
 * id 배열을 기술 스택 slug 배열로 복원합니다.
 */
export const getTechStackSlugsByIds = async ({
  ids,
  supabase,
}: {
  ids: string[];
  supabase: SupabaseClient;
}): Promise<string[]> => {
  if (ids.length === 0) return [];

  const { data, error } = await supabase.from('tech_stacks').select('id,slug').in('id', ids);

  if (error) {
    throw new Error(`[tech-stacks] id 조회 실패: ${error.message}`);
  }

  const techStackSlugById = new Map(
    (data ?? []).map(row => [(row as { id: string }).id, (row as { slug: string }).slug]),
  );

  return ids
    .map(id => techStackSlugById.get(id))
    .filter((slug): slug is string => typeof slug === 'string');
};

/**
 * 프로젝트 id 목록별 기술 스택을 한 번에 조회합니다.
 */
export const getProjectTechStackMap = async (
  projectIds: string[],
): Promise<Map<string, TechStack[]>> => {
  if (projectIds.length === 0) return new Map();

  const rows = await getDb()
    .select({
      category: techStacks.category,
      id: techStacks.id,
      name: techStacks.name,
      projectId: projectTechStacks.projectId,
      slug: techStacks.slug,
    })
    .from(projectTechStacks)
    .innerJoin(techStacks, eq(techStacks.id, projectTechStacks.techStackId))
    .where(inArray(projectTechStacks.projectId, projectIds));

  const techStacksByProjectId = new Map(
    projectIds.map(projectId => [projectId, [] as TechStack[]]),
  );

  rows.forEach(({ projectId, ...techStack }) => {
    const items = techStacksByProjectId.get(projectId) ?? [];
    items.push(techStack);
    techStacksByProjectId.set(projectId, items);
  });

  techStacksByProjectId.forEach((items, projectId) => {
    techStacksByProjectId.set(projectId, sortTechStacks(items));
  });

  return techStacksByProjectId;
};
