'use server';

import { eq, inArray } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';

import { createProjectCacheTag, PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import { locales } from '@/i18n/routing';
import { validateActionInput } from '@/shared/lib/action/validate-action-input';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { getDb } from '@/shared/lib/db/client';
import { projects } from '@/shared/lib/db/schema';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

const updateProjectDisplayOrderSchema = z.object({
  orderedProjectIds: z.array(z.string().trim().min(1)).min(1, '대상 프로젝트가 없습니다.'),
});

/**
 * 프로젝트 정렬 변경 후 관리자/공개 경로를 다시 검증합니다.
 */
const revalidateProjectOrderPaths = () => {
  revalidatePath(buildAdminSubPath('/content'));

  locales.forEach(itemLocale => {
    revalidatePath(
      buildLocalizedPathname({
        locale: itemLocale,
        pathname: '/project',
      }),
    );
    revalidatePath(
      buildLocalizedPathname({
        locale: itemLocale,
        pathname: '/',
      }),
    );
  });
};

/**
 * 관리자가 전달한 프로젝트 배열 순서대로 `display_order`를 다시 저장합니다.
 */
export const updateProjectDisplayOrderAction = async (input: { orderedProjectIds: string[] }) => {
  const validation = validateActionInput(updateProjectDisplayOrderSchema, input);

  if (!validation.ok) throw new Error(validation.errorMessage);

  const { orderedProjectIds } = validation.data;

  await requireAdmin({ onUnauthorized: 'throw' });

  if (new Set(orderedProjectIds).size !== orderedProjectIds.length) {
    throw new Error('project.invalidOrderRequest');
  }

  const db = getDb();
  const existingProjects = await db
    .select({ id: projects.id })
    .from(projects)
    .where(inArray(projects.id, orderedProjectIds))
    .catch(() => {
      throw new Error('project.orderUpdateFailed');
    });

  const existingProjectIdSet = new Set(existingProjects.map(project => project.id));
  const validatedProjectIds = orderedProjectIds.filter(projectId =>
    existingProjectIdSet.has(projectId),
  );

  if (validatedProjectIds.length !== orderedProjectIds.length) {
    throw new Error('project.invalidOrderRequest');
  }

  // 순서는 한꺼번에 바뀌어야 해서 batch 하나로 보냅니다. 중간에 실패하면 두 프로젝트가 같은 순서를 갖게 됩니다
  const [firstUpdate, ...restUpdates] = validatedProjectIds.map((id, index) =>
    db
      .update(projects)
      .set({ displayOrder: index + 1 })
      .where(eq(projects.id, id)),
  );
  await db.batch([firstUpdate, ...restUpdates]).catch(() => {
    throw new Error('project.orderUpdateFailed');
  });

  revalidateTag(PROJECTS_CACHE_TAG);
  validatedProjectIds.forEach(projectId => {
    revalidateTag(createProjectCacheTag(projectId));
  });
  revalidateProjectOrderPaths();
};
