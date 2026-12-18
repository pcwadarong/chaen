// @vitest-environment node
import { vi } from 'vitest';

import {
  getArticleDetailList,
  getArticleDetailListWindow,
} from '@/entities/article/api/detail/get-article-detail-list';
import { articles, articleTranslations } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const FUTURE = '2999-01-01T00:00:00.000Z';

type ArticleLocale = 'en' | 'fr' | 'ja' | 'ko';

const day = (date: number) => `2026-03-${String(date).padStart(2, '0')}T00:00:00.000Z`;

/**
 * 글 한 건과 번역들을 넣습니다. 번역 제목은 `{id} {locale}`, 요약은 `{id} {locale} 요약`입니다.
 */
const insertArticle = async ({
  id,
  locales = ['ko'],
  publishAt,
  slug = id,
  visibility = 'public',
}: {
  id: string;
  locales?: ArticleLocale[];
  publishAt: string | null;
  slug?: string | null;
  visibility?: 'private' | 'public';
}) => {
  const db = testDatabase.database;

  await db.insert(articles).values({ createdAt: day(1), id, publishAt, slug, visibility });
  await db.insert(articleTranslations).values(
    locales.map(locale => ({
      articleId: id,
      description: `${id} ${locale} 요약`,
      locale,
      title: `${id} ${locale}`,
    })),
  );
};

/** 아카이브 항목 하나를 기대값 모양으로 만듭니다. */
const archiveItem = (id: string, date: number, locale: ArticleLocale = 'ko') => ({
  description: `${id} ${locale} 요약`,
  id,
  publish_at: day(date),
  slug: id,
  title: `${id} ${locale}`,
});

describe('getArticleDetailList', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('공개 글 요약을 최신순으로 돌려주고, 비공개 글과 예약 글, slug 없는 글은 뺀다', async () => {
    await insertArticle({ id: 'older', publishAt: day(1) });
    await insertArticle({ id: 'newer', publishAt: day(2) });
    await insertArticle({ id: 'private', publishAt: day(3), visibility: 'private' });
    await insertArticle({ id: 'scheduled', publishAt: FUTURE });
    await insertArticle({ id: 'draft', publishAt: null });
    await insertArticle({ id: 'no-slug', publishAt: day(4), slug: null });

    await expect(getArticleDetailList({ locale: 'ko' })).resolves.toEqual({
      items: [archiveItem('newer', 2), archiveItem('older', 1)],
      nextCursor: null,
    });
  });

  it('요청 언어 번역이 없는 글은 대체 언어 번역으로 보여준다', async () => {
    await insertArticle({ id: 'en-and-ja', locales: ['ja', 'en'], publishAt: day(2) });
    await insertArticle({ id: 'ko-and-fr', locales: ['ko', 'fr'], publishAt: day(1) });

    const result = await getArticleDetailList({ locale: 'fr' });

    expect(result.items).toEqual([
      archiveItem('en-and-ja', 2, 'en'),
      archiveItem('ko-and-fr', 1, 'fr'),
    ]);
  });

  it('limit보다 글이 많으면 다음 cursor를 주고, 그 cursor로 겹치지 않게 이어 읽는다', async () => {
    await insertArticle({ id: 'a', publishAt: day(1) });
    await insertArticle({ id: 'b', publishAt: day(2) });
    await insertArticle({ id: 'c', publishAt: day(3) });

    const firstPage = await getArticleDetailList({ limit: 2, locale: 'ko' });
    const secondPage = await getArticleDetailList({
      cursor: firstPage.nextCursor,
      limit: 2,
      locale: 'ko',
    });

    expect(firstPage.items.map(item => item.id)).toEqual(['c', 'b']);
    expect(firstPage.nextCursor).not.toBeNull();
    expect(secondPage).toEqual({ items: [archiveItem('a', 1)], nextCursor: null });
  });

  it('다음 페이지는 첫 페이지를 요청한 언어로 이어서 보여준다', async () => {
    await insertArticle({ id: 'a', locales: ['ko', 'en'], publishAt: day(1) });
    await insertArticle({ id: 'b', locales: ['ko', 'en'], publishAt: day(2) });

    const firstPage = await getArticleDetailList({ limit: 1, locale: 'en' });
    const secondPage = await getArticleDetailList({
      cursor: firstPage.nextCursor,
      limit: 1,
      locale: 'ko',
    });

    expect(firstPage.items.map(item => item.title)).toEqual(['b en']);
    expect(secondPage.items.map(item => item.title)).toEqual(['a en']);
  });

  it('글이 없으면 빈 목록을 돌려준다', async () => {
    await expect(getArticleDetailList({ locale: 'ko' })).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
  });
});

describe('getArticleDetailListWindow', () => {
  const currentItem = {
    description: 'current summary',
    id: 'current',
    publish_at: day(10),
    slug: 'current',
    title: 'Current Article',
  };

  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await insertArticle({ id: 'current', publishAt: day(10) });
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('현재 글 아래쪽 이전 글이 모자라면 위쪽에 현재 글과 가까운 최신 글을 더 채운다', async () => {
    await insertArticle({ id: 'older-1', publishAt: day(9) });
    await insertArticle({ id: 'newer-1', publishAt: day(11) });
    await insertArticle({ id: 'newer-2', publishAt: day(12) });
    await insertArticle({ id: 'newer-3', publishAt: day(13) });

    const result = await getArticleDetailListWindow({ currentItem, limit: 4, locale: 'ko' });

    expect(result).toEqual({
      items: [
        archiveItem('newer-2', 12),
        archiveItem('newer-1', 11),
        currentItem,
        archiveItem('older-1', 9),
      ],
      nextCursor: null,
    });
  });

  it('양쪽에 글이 넉넉하면 위쪽은 한 칸만 두고 나머지는 이전 글로 채운 뒤 다음 cursor를 준다', async () => {
    for (let date = 1; date <= 9; date += 1) {
      await insertArticle({ id: `older-${date}`, publishAt: day(date) });
    }
    await insertArticle({ id: 'newer-1', publishAt: day(11) });
    await insertArticle({ id: 'newer-2', publishAt: day(12) });

    const result = await getArticleDetailListWindow({ currentItem, limit: 5, locale: 'ko' });

    expect(result.items.map(item => item.id)).toEqual([
      'newer-1',
      'current',
      'older-9',
      'older-8',
      'older-7',
    ]);
    expect(result.nextCursor).not.toBeNull();

    const nextPage = await getArticleDetailList({
      cursor: result.nextCursor,
      limit: 2,
      locale: 'ko',
    });

    expect(nextPage.items.map(item => item.id)).toEqual(['older-6', 'older-5']);
  });

  it('현재 글과 발행 시각이 같은 글은 id 순서로 위아래를 나눈다', async () => {
    await insertArticle({ id: 'a-same-time', publishAt: day(10) });
    await insertArticle({ id: 'z-same-time', publishAt: day(10) });

    const result = await getArticleDetailListWindow({ currentItem, limit: 3, locale: 'ko' });

    expect(result.items.map(item => item.id)).toEqual(['z-same-time', 'current', 'a-same-time']);
  });

  it('위쪽 최신 글에도 비공개 글과 예약 글은 넣지 않는다', async () => {
    await insertArticle({ id: 'older-1', publishAt: day(9) });
    await insertArticle({ id: 'newer-private', publishAt: day(11), visibility: 'private' });
    await insertArticle({ id: 'newer-scheduled', publishAt: FUTURE });
    await insertArticle({ id: 'newer-public', publishAt: day(12) });

    const result = await getArticleDetailListWindow({ currentItem, limit: 4, locale: 'ko' });

    expect(result.items.map(item => item.id)).toEqual(['newer-public', 'current', 'older-1']);
  });

  it('limit이 1이면 현재 글 하나만 돌려준다', async () => {
    await insertArticle({ id: 'older-1', publishAt: day(9) });

    await expect(
      getArticleDetailListWindow({ currentItem, limit: 1, locale: 'ko' }),
    ).resolves.toEqual({ items: [currentItem], nextCursor: null });
  });
});
