// @vitest-environment node

import { revalidatePath, revalidateTag } from 'next/cache';
import { vi } from 'vitest';

import { updateProjectVisibilityAction } from '@/features/manage-project/api/update-project-visibility';
import { projects } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(async () => ({ isAdmin: true })),
}));

beforeEach(async () => {
  testDatabase = createTestDatabase();
  vi.clearAllMocks();
  await testDatabase.database.insert(projects).values([
    { createdAt: '2026-03-01T00:00:00.000Z', id: 'project-1', slug: 'project-1-slug' },
    { createdAt: '2026-03-01T00:00:00.000Z', id: 'project-2', slug: 'project-2-slug' },
  ]);
});

afterEach(() => testDatabase.sqlite.close());

describe('updateProjectVisibilityAction', () => {
  it('고른 프로젝트의 공개 상태만 바꾸고 관리자/공개 경로를 다시 검증한다', async () => {
    await updateProjectVisibilityAction({
      projectId: 'project-1',
      projectSlug: 'project-1-slug',
      visibility: 'private',
    });

    await expect(
      testDatabase.database
        .select({ id: projects.id, visibility: projects.visibility })
        .from(projects),
    ).resolves.toEqual([
      { id: 'project-1', visibility: 'private' },
      { id: 'project-2', visibility: 'public' },
    ]);
    expect(revalidateTag).toHaveBeenCalledWith('projects');
    expect(revalidateTag).toHaveBeenCalledWith('project:project-1');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/content');
    expect(revalidatePath).toHaveBeenCalledWith('/en/project/project-1-slug');
    expect(revalidatePath).toHaveBeenCalledWith('/en');
  });
});
