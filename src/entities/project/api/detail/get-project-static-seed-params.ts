import { and, desc, eq, isNotNull, lte } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { projects } from '@/shared/lib/db/schema';

type ProjectStaticSeedParam = {
  id: string;
};

/**
 * 배포할 때 미리 만들 프로젝트 상세의 slug를 모두 반환합니다.
 * 빠진 프로젝트는 첫 방문자가 페이지를 만드는 동안 로딩 표시 없이 기다립니다.
 */
export const getProjectStaticSeedParams = async (): Promise<ProjectStaticSeedParam[]> => {
  // 미리 만들기는 빠져도 되는 최적화라, 조회가 실패해도 배포를 막지 않습니다.
  const rows = await getDb()
    .select({ slug: projects.slug })
    .from(projects)
    .where(
      and(
        eq(projects.visibility, 'public'),
        isNotNull(projects.slug),
        isNotNull(projects.publishAt),
        lte(projects.publishAt, new Date().toISOString()),
      ),
    )
    .orderBy(desc(projects.publishAt))
    .catch(() => []);

  return rows
    .map(item => item.slug?.trim() ?? '')
    .filter(Boolean)
    .map(id => ({ id }));
};
