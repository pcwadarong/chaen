// @vitest-environment node

import { vi } from 'vitest';

import { checkSlugDuplicate } from '@/entities/editor/api/check-slug-duplicate';
import { articles, projects } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const CREATED_AT = '2026-03-01T00:00:00.000Z';

beforeEach(async () => {
  testDatabase = createTestDatabase();
  await testDatabase.database
    .insert(articles)
    .values({ createdAt: CREATED_AT, id: 'a-1', slug: 'taken' });
  await testDatabase.database
    .insert(projects)
    .values({ createdAt: CREATED_AT, id: 'p-1', slug: 'project-slug' });
});

afterEach(() => testDatabase.sqlite.close());

describe('checkSlugDuplicate', () => {
  it('글이 쓰는 slug면 중복과 그 표를 알려준다', async () => {
    await expect(checkSlugDuplicate(' Taken ')).resolves.toEqual({
      data: { duplicate: true, source: 'articles' },
      schemaMissing: false,
    });
  });

  it('종류를 정하면 그 표만 본다', async () => {
    await expect(checkSlugDuplicate('project-slug', { type: 'article' })).resolves.toEqual({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });
    await expect(checkSlugDuplicate('project-slug', { type: 'project' })).resolves.toMatchObject({
      data: { duplicate: true, source: 'projects' },
    });
  });

  it('수정 중인 자기 자신은 중복으로 치지 않는다', async () => {
    await expect(
      checkSlugDuplicate('taken', { excludeId: 'a-1', type: 'article' }),
    ).resolves.toMatchObject({ data: { duplicate: false } });
  });

  it('빈 slug는 조회하지 않고 사용 가능으로 본다', async () => {
    await expect(checkSlugDuplicate('   ')).resolves.toMatchObject({
      data: { duplicate: false, source: null },
    });
  });
});
