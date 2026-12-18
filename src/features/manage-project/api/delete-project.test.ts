// @vitest-environment node

import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { vi } from 'vitest';

import { deleteProjectAction } from '@/features/manage-project/api/delete-project';
import {
  drafts,
  projects,
  projectTechStacks,
  projectTranslations,
  techStacks,
} from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(async () => ({ isAdmin: true })),
}));

const db = () => testDatabase.database;

const insertProjectWithDependents = async (id: string) => {
  await db()
    .insert(projects)
    .values({ createdAt: '2026-03-01T00:00:00.000Z', id, slug: `${id}-slug` });
  await db().insert(projectTranslations).values({ locale: 'ko', projectId: id, title: '제목' });
  await db().insert(projectTechStacks).values({ projectId: id, techStackId: 'stack-1' });
  await db()
    .insert(drafts)
    .values({
      content: {},
      contentId: id,
      contentType: 'project',
      description: {},
      id: `${id}-draft`,
      tags: [],
      title: {},
    });
};

beforeEach(async () => {
  testDatabase = createTestDatabase();
  vi.clearAllMocks();
  await db()
    .insert(techStacks)
    .values({ category: 'frontend', id: 'stack-1', name: 'React', slug: 'react' });
});

afterEach(() => testDatabase.sqlite.close());

describe('deleteProjectAction', () => {
  it('프로젝트와 번역, 기술 스택 연결, 초안을 함께 지우고 기술 스택 자체는 남긴다', async () => {
    await insertProjectWithDependents('project-1');
    await insertProjectWithDependents('project-2');

    await deleteProjectAction({ projectId: 'project-1', projectSlug: 'project-1-slug' });

    for (const table of [projects, projectTranslations, projectTechStacks, drafts]) {
      await expect(db().select().from(table)).resolves.toHaveLength(1);
    }
    await expect(db().select().from(techStacks)).resolves.toHaveLength(1);
  });

  it('홈 노출 경로까지 정리하고 목록으로 이동한다', async () => {
    await insertProjectWithDependents('project-1');

    await deleteProjectAction({ projectId: 'project-1', projectSlug: 'project-1-slug' });

    expect(revalidateTag).toHaveBeenCalledWith('projects');
    expect(revalidateTag).toHaveBeenCalledWith('project:project-1');
    expect(revalidatePath).toHaveBeenCalledWith('/ko/project/project-1-slug');
    expect(revalidatePath).toHaveBeenCalledWith('/en');
    expect(redirect).toHaveBeenCalledWith('/ko/project');
  });
});
