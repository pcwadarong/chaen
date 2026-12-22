// @vitest-environment node
import { vi } from 'vitest';

import {
  getAllTags,
  getPublicArticleTagSlugs,
  getRelatedTagSlugs,
  getTagIdBySlug,
  getTagLabelMapBySlugs,
} from '@/entities/tag/api/query-tags';
import { articles, articleTags, tags, tagTranslations } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const PAST = '2026-01-01T00:00:00.000Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

const seed = async () => {
  const db = testDatabase.database;

  await db.insert(tags).values([
    { id: 'tag-react', slug: 'react' },
    { id: 'tag-three', slug: 'threejs' },
    { id: 'tag-draft', slug: 'draft-only' },
  ]);
  await db.insert(tagTranslations).values([
    { label: '리액트', locale: 'ko', tagId: 'tag-react' },
    { label: 'React', locale: 'en', tagId: 'tag-react' },
    { label: '쓰리', locale: 'ko', tagId: 'tag-three' },
  ]);
  await db.insert(articles).values([
    { createdAt: PAST, id: 'a-public', publishAt: PAST, slug: 'public', visibility: 'public' },
    { createdAt: PAST, id: 'a-private', publishAt: PAST, slug: 'private', visibility: 'private' },
    { createdAt: PAST, id: 'a-scheduled', publishAt: FUTURE, slug: 'later', visibility: 'public' },
  ]);
  await db.insert(articleTags).values([
    { articleId: 'a-public', tagId: 'tag-react' },
    { articleId: 'a-public', tagId: 'tag-three' },
    { articleId: 'a-private', tagId: 'tag-draft' },
    { articleId: 'a-scheduled', tagId: 'tag-draft' },
  ]);
};

describe('query-tags', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await seed();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('전체 태그를 slug 오름차순으로 돌려준다', async () => {
    const result = await getAllTags();

    expect(result.data.map(tag => tag.slug)).toEqual(['draft-only', 'react', 'threejs']);
  });

  it('slug로 태그 id를 찾고, 없으면 null을 돌려준다', async () => {
    await expect(getTagIdBySlug('react')).resolves.toEqual({
      data: 'tag-react',
      schemaMissing: false,
    });
    await expect(getTagIdBySlug('missing')).resolves.toEqual({
      data: null,
      schemaMissing: false,
    });
  });

  it('글에 연결된 태그 slug를 돌려준다', async () => {
    const result = await getRelatedTagSlugs({
      entityColumn: 'article_id',
      entityId: 'a-public',
      relationTable: 'article_tags',
    });

    expect(result.data.sort()).toEqual(['react', 'threejs']);
  });

  it('요청한 언어의 라벨만 맵으로 돌려준다', async () => {
    const result = await getTagLabelMapBySlugs({ locale: 'KO', slugs: [' React ', 'threejs'] });

    expect(Object.fromEntries(result.data)).toEqual({ react: '리액트', threejs: '쓰리' });
  });

  it('비공개 글과 예약 글에만 달린 태그는 공개 태그 목록에서 뺀다', async () => {
    const result = await getPublicArticleTagSlugs();

    expect(result.data).toEqual(['react', 'threejs']);
  });
});
