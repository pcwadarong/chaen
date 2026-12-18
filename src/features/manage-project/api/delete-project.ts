'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { createProjectCacheTag, PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import { ADMIN_LOCALE } from '@/features/admin-session/model/admin-path';
import { locales } from '@/i18n/routing';
import { validateActionInput } from '@/shared/lib/action/validate-action-input';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { getDb } from '@/shared/lib/db/client';
import { drafts, projects } from '@/shared/lib/db/schema';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

const deleteProjectSchema = z.object({
  projectId: z.string().trim().min(1, '대상 프로젝트를 확인할 수 없습니다.'),
  projectSlug: z.string().trim().min(1, '대상 프로젝트 경로를 확인할 수 없습니다.'),
});

const PROJECT_DELETE_FAILED = 'project.deleteFailed';

/**
 * locale별 공개 프로젝트 경로와 홈 노출 경로를 다시 검증합니다.
 */
const revalidateProjectPublicPaths = (projectSlug: string) => {
  locales.forEach(locale => {
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: '/project',
      }),
    );
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: `/project/${projectSlug}`,
      }),
    );
    revalidatePath(
      buildLocalizedPathname({
        locale,
        pathname: '/',
      }),
    );
  });
};

/**
 * 관리자만 공개 프로젝트를 삭제하고 목록으로 이동합니다.
 */
export const deleteProjectAction = async (input: { projectId: string; projectSlug: string }) => {
  const validation = validateActionInput(deleteProjectSchema, input);

  if (!validation.ok) {
    throw new Error(validation.errorMessage);
  }

  await requireAdmin({ onUnauthorized: 'throw' });

  const { projectId, projectSlug } = validation.data;
  const db = getDb();

  // 번역, 기술 스택은 외래 키의 ON DELETE CASCADE가 함께 지웁니다.
  // 초안은 아직 발행 전일 수 있어 외래 키가 없으므로 같은 batch에서 직접 지워, 본문만 지워지고 초안이 남는 일을 막습니다.
  await db
    .batch([
      db
        .delete(drafts)
        .where(and(eq(drafts.contentType, 'project'), eq(drafts.contentId, projectId))),
      db.delete(projects).where(eq(projects.id, projectId)),
    ])
    .catch(() => {
      throw new Error(PROJECT_DELETE_FAILED);
    });

  revalidateProjectPublicPaths(projectSlug);
  revalidateTag(PROJECTS_CACHE_TAG);
  revalidateTag(createProjectCacheTag(projectId));

  redirect(
    buildLocalizedPathname({
      locale: ADMIN_LOCALE,
      pathname: '/project',
    }),
  );
};
