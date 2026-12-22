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
