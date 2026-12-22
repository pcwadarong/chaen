// @vitest-environment node

import { vi } from 'vitest';

import {
  getAdminArticles,
  getAdminTopArticles,
} from '@/entities/article/api/list/get-admin-articles';
import { articles, articleTranslations } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const insertArticle = async ({
  createdAt = '2026-03-01T00:00:00.000Z',
  id,
  publishAt,
  titles,
  viewCount = 0,
}: {
  createdAt?: string;
  id: string;
  publishAt: string | null;
  titles: Partial<Record<'en' | 'ko', string>>;
  viewCount?: number;
}) => {
  await testDatabase.database.insert(articles).values({ createdAt, id, publishAt, viewCount });
  await testDatabase.database.insert(articleTranslations).values(
    Object.entries(titles).map(([locale, title]) => ({
      articleId: id,
      locale: locale as 'en' | 'ko',
      title,
    })),
  );
};

beforeEach(async () => {
  testDatabase = createTestDatabase();
  await insertArticle({
    id: 'old',
    publishAt: '2026-01-01T00:00:00.000Z',
    titles: { en: 'Old', ko: '옛 글' },
    viewCount: 50,
  });
  await insertArticle({
    id: 'new',
    publishAt: '2026-03-01T00:00:00.000Z',
    titles: { en: 'English only' },
    viewCount: 5,
  });
  await insertArticle({ id: 'draft', publishAt: null, titles: { ko: '발행 전' }, viewCount: 50 });
});

afterEach(() => testDatabase.sqlite.close());

describe('getAdminArticles', () => {
  it('최근 발행 순으로, 발행일 없는 글은 뒤에, 제목은 한국어를 먼저 쓴다', async () => {
    const items = await getAdminArticles();

    expect(items.map(item => [item.id, item.title])).toEqual([
      ['new', 'English only'],
      ['old', '옛 글'],
      ['draft', '발행 전'],
    ]);
    expect(items[0]).toMatchObject({ view_count: 5, visibility: 'public' });
  });

  it('번역이 하나도 없는 글이 있으면 빈 제목으로 넘기지 않고 알린다', async () => {
    await testDatabase.database.insert(articles).values({
      createdAt: '2026-03-01T00:00:00.000Z',
      id: 'empty',
      publishAt: '2026-04-01T00:00:00.000Z',
    });

    await expect(getAdminArticles()).rejects.toThrow('articleId=empty');
  });
});

describe('getAdminTopArticles', () => {
  it('조회수 순으로, 같으면 발행일이 있는 최근 글부터 개수만큼 돌려준다', async () => {
    const items = await getAdminTopArticles({ limit: 2 });

    expect(items.map(item => item.id)).toEqual(['old', 'draft']);
  });
});
