// @vitest-environment node

import { asc } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { vi } from 'vitest';

import { updateProjectDisplayOrderAction } from '@/features/manage-project/api/update-project-display-order';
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

const readOrder = () =>
  testDatabase.database
    .select({ displayOrder: projects.displayOrder, id: projects.id })
    .from(projects)
    .orderBy(asc(projects.id));

beforeEach(async () => {
  testDatabase = createTestDatabase();
  vi.clearAllMocks();
  await testDatabase.database.insert(projects).values(
    ['project-1', 'project-2'].map((id, index) => ({
      createdAt: '2026-03-01T00:00:00.000Z',
      displayOrder: index + 1,
      id,
    })),
  );
});

afterEach(() => testDatabase.sqlite.close());

describe('updateProjectDisplayOrderAction', () => {
  it('받은 순서대로 display_order를 다시 저장하고 공개 경로를 재검증한다', async () => {
    await updateProjectDisplayOrderAction({ orderedProjectIds: ['project-2', 'project-1'] });

    await expect(readOrder()).resolves.toEqual([
      { displayOrder: 2, id: 'project-1' },
      { displayOrder: 1, id: 'project-2' },
    ]);
    expect(revalidateTag).toHaveBeenCalledWith('projects');
    expect(revalidateTag).toHaveBeenCalledWith('project:project-2');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/content');
    expect(revalidatePath).toHaveBeenCalledWith('/en/project');
    expect(revalidatePath).toHaveBeenCalledWith('/ko');
  });

  it('없는 프로젝트가 섞이면 아무 순서도 바꾸지 않는다', async () => {
    await expect(
      updateProjectDisplayOrderAction({ orderedProjectIds: ['project-2', 'project-gone'] }),
    ).rejects.toThrow('project.invalidOrderRequest');

    await expect(readOrder()).resolves.toEqual([
      { displayOrder: 1, id: 'project-1' },
      { displayOrder: 2, id: 'project-2' },
    ]);
  });

  it('같은 프로젝트가 두 번 오면 거절한다', async () => {
    await expect(
      updateProjectDisplayOrderAction({ orderedProjectIds: ['project-1', 'project-1'] }),
    ).rejects.toThrow('project.invalidOrderRequest');
  });
});
