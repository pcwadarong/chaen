import { asc, desc, inArray, sql } from 'drizzle-orm';

import type { AdminProjectListItem } from '@/entities/project/model/types';
import { getDb } from '@/shared/lib/db/client';
import { projects, projectTranslations } from '@/shared/lib/db/schema';

import 'server-only';

/**
 * 관리자 콘텐츠 화면에 사용할 프로젝트 목록을 공개 목록과 같은 순서로 조회합니다.
 * 제목은 한국어를 우선으로 쓰고, 없으면 조회된 첫 번역을 씁니다.
 *
 * @param limit 가져올 최대 개수입니다. 기본 50개입니다.
 * @returns 제목이 붙은 프로젝트 목록입니다. 번역이 하나도 없는 프로젝트가 있으면 예외를 던집니다.
 */
export const getAdminProjects = async ({
  limit = 50,
}: {
  limit?: number;
} = {}): Promise<AdminProjectListItem[]> => {
  const db = getDb();
  const rows = await db
    .select({
      created_at: projects.createdAt,
      display_order: projects.displayOrder,
      id: projects.id,
      publish_at: projects.publishAt,
      slug: projects.slug,
      thumbnail_url: projects.thumbnailUrl,
      updated_at: projects.updatedAt,
      visibility: projects.visibility,
    })
    .from(projects)
    .orderBy(
      asc(projects.displayOrder),
      // 발행일이 없는 프로젝트는 Postgres의 `nulls last`처럼 뒤로 보냅니다.
      asc(sql`${projects.publishAt} IS NULL`),
      desc(projects.publishAt),
      desc(projects.createdAt),
    )
    .limit(limit);

  if (rows.length === 0) return [];

  // 제목만 함께 받습니다. 본문도 같은 테이블에 있어 필요한 열을 적습니다.
  const translations = await db
    .select({
      locale: projectTranslations.locale,
      projectId: projectTranslations.projectId,
      title: projectTranslations.title,
    })
    .from(projectTranslations)
    .where(
      inArray(
        projectTranslations.projectId,
        rows.map(row => row.id),
      ),
    );
  const titleByProjectId = new Map<string, string>();
  translations.forEach(({ locale, projectId, title }) => {
    if (locale === 'ko' || !titleByProjectId.has(projectId)) titleByProjectId.set(projectId, title);
  });

  return rows.map(row => {
    const title = titleByProjectId.get(row.id);
    if (title === undefined) {
      throw new Error(`[admin-projects] 조회 가능한 번역이 없습니다. projectId=${row.id}`);
    }

    return { ...row, title };
  });
};
