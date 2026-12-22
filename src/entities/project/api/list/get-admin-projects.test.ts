// @vitest-environment node

import { vi } from 'vitest';

import { getAdminProjects } from '@/entities/project/api/list/get-admin-projects';
import { projects, projectTranslations } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const insertProject = async (id: string, displayOrder: number, publishAt: string | null) => {
  await testDatabase.database
    .insert(projects)
    .values({ createdAt: '2026-03-01T00:00:00.000Z', displayOrder, id, publishAt });
  await testDatabase.database.insert(projectTranslations).values([
    { locale: 'en', projectId: id, title: `${id} en` },
    { locale: 'ko', projectId: id, title: `${id} ko` },
  ]);
};

beforeEach(async () => {
  testDatabase = createTestDatabase();
  await insertProject('second', 2, '2026-03-01T00:00:00.000Z');
  await insertProject('first-unpublished', 1, null);
  await insertProject('first-published', 1, '2026-02-01T00:00:00.000Z');
});

afterEach(() => testDatabase.sqlite.close());

describe('getAdminProjects', () => {
  it('정렬값 순서로, 같으면 발행일 있는 최근 것부터, 한국어 제목으로 돌려준다', async () => {
    const items = await getAdminProjects();

    expect(items.map(item => [item.id, item.title, item.display_order])).toEqual([
      ['first-published', 'first-published ko', 1],
      ['first-unpublished', 'first-unpublished ko', 1],
      ['second', 'second ko', 2],
    ]);
  });
});
