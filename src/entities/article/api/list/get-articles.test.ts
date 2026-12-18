// @vitest-environment node
import type { SQL } from 'drizzle-orm';
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core';
import type { StatementSync } from 'node:sqlite';
import { vi } from 'vitest';

import {
  getArticles,
  getResolvedArticlesFirstPage,
} from '@/entities/article/api/list/get-articles';
import { articles, articleTags, articleTranslations, tags } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

const dialect = new SQLiteSyncDialect();

/**
 * 검색은 `db.all(sql)`로 날 SQL을 실행하고 열 이름이 붙은 행을 기대합니다(D1이 그렇게 돌려줍니다).
 * 공용 테스트 DB는 조인 결과를 지키려고 행을 배열로 돌려주므로, 날 SQL만 열 이름 객체로 돌려주게 감쌉니다.
 */
const withNamedRawRows = ({ database, sqlite }: ReturnType<typeof createTestDatabase>) =>
  new Proxy(database, {
    get: (target, property, receiver) => {
      if (property !== 'all') return Reflect.get(target, property, receiver);

      return async (query: SQL) => {
        const { params, sql } = dialect.sqlToQuery(query);
        return sqlite.prepare(sql).all(...(params as Parameters<StatementSync['all']>));
      };
    },
  });

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => withNamedRawRows(testDatabase),
}));

const FUTURE = '2999-01-01T00:00:00.000Z';

type ArticleLocale = 'en' | 'fr' | 'ja' | 'ko';

type SeedTranslation = {
  content?: string;
  description?: string;
  locale: ArticleLocale;
  title?: string;
};

/**
 * 글 한 건과 번역들을 넣습니다. 기본값은 지금 공개된 글이고, 번역 제목은 `{id} {locale}`입니다.
 */
const insertArticle = async ({
  id,
  publishAt,
  slug = id,
  translations,
  visibility = 'public',
}: {
  id: string;
  publishAt: string | null;
  slug?: string | null;
  translations: SeedTranslation[];
  visibility?: 'private' | 'public';
}) => {
  const db = testDatabase.database;

  await db
    .insert(articles)
    .values({ createdAt: '2026-01-01T00:00:00.000Z', id, publishAt, slug, visibility });
  await db.insert(articleTranslations).values(
    translations.map(({ content = '', description, locale, title }) => ({
      articleId: id,
      content,
      description: description ?? `${id} ${locale} 요약`,
      locale,
      title: title ?? `${id} ${locale}`,
    })),
  );
};

const day = (date: number) => `2026-03-${String(date).padStart(2, '0')}T00:00:00.000Z`;

describe('getArticles', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  describe('기본 목록', () => {
    it('공개 글을 최신순으로 돌려주고, 글마다 요청 언어가 없으면 대체 언어 번역을 붙인다', async () => {
      await insertArticle({
        id: 'article-ja',
        publishAt: day(2),
        translations: [{ locale: 'ja' }, { locale: 'ko' }],
      });
      await insertArticle({
        id: 'article-ko-only',
        publishAt: day(1),
        translations: [{ locale: 'ko' }, { locale: 'en' }],
      });

      const result = await getArticles({ locale: 'JA' });

      expect(result).toEqual({
        items: [
          {
            description: 'article-ja ja 요약',
            id: 'article-ja',
            publish_at: day(2),
            slug: 'article-ja',
            thumbnail_url: null,
            title: 'article-ja ja',
          },
          {
            description: 'article-ko-only ko 요약',
            id: 'article-ko-only',
            publish_at: day(1),
            slug: 'article-ko-only',
            thumbnail_url: null,
            title: 'article-ko-only ko',
          },
        ],
        nextCursor: null,
        totalCount: null,
      });
    });

    it('비공개 글, 예약 글, 발행 시각이나 slug가 없는 글은 목록에서 뺀다', async () => {
      await insertArticle({ id: 'public', publishAt: day(1), translations: [{ locale: 'ko' }] });
      await insertArticle({
        id: 'private',
        publishAt: day(2),
        translations: [{ locale: 'ko' }],
        visibility: 'private',
      });
      await insertArticle({ id: 'scheduled', publishAt: FUTURE, translations: [{ locale: 'ko' }] });
      await insertArticle({ id: 'draft', publishAt: null, translations: [{ locale: 'ko' }] });
      await insertArticle({
        id: 'no-slug',
        publishAt: day(3),
        slug: null,
        translations: [{ locale: 'ko' }],
      });

      const result = await getArticles({ locale: 'ko' });

      expect(result.items.map(item => item.id)).toEqual(['public']);
    });

    it('limit보다 글이 많으면 다음 cursor를 주고, 그 cursor로 겹치지 않게 이어 읽는다', async () => {
      for (let date = 1; date <= 11; date += 1) {
        await insertArticle({
          id: `article-${String(date).padStart(2, '0')}`,
          publishAt: day(date),
          translations: [{ locale: 'ko' }],
        });
      }

      const firstPage = await getArticles({ limit: 10, locale: 'ko' });

      expect(firstPage.items).toHaveLength(10);
      expect(firstPage.items[0]?.id).toBe('article-11');
      expect(firstPage.nextCursor).not.toBeNull();

      const secondPage = await getArticles({
        cursor: firstPage.nextCursor,
        limit: 10,
        locale: 'ko',
      });

      expect(secondPage.items.map(item => item.id)).toEqual(['article-01']);
      expect(secondPage.nextCursor).toBeNull();
    });

    it('발행 시각이 같은 글은 id 내림차순으로 나누어 빠짐없이 이어 읽는다', async () => {
      await insertArticle({ id: 'a', publishAt: day(1), translations: [{ locale: 'ko' }] });
      await insertArticle({ id: 'b', publishAt: day(1), translations: [{ locale: 'ko' }] });
      await insertArticle({ id: 'c', publishAt: day(1), translations: [{ locale: 'ko' }] });

      const firstPage = await getArticles({ limit: 2, locale: 'ko' });
      const secondPage = await getArticles({
        cursor: firstPage.nextCursor,
        limit: 2,
        locale: 'ko',
      });

      expect(firstPage.items.map(item => item.id)).toEqual(['c', 'b']);
      expect(secondPage.items.map(item => item.id)).toEqual(['a']);
    });

    it('글이 없으면 빈 페이지를 돌려준다', async () => {
      await expect(getArticles({ locale: 'ko' })).resolves.toEqual({
        items: [],
        nextCursor: null,
        totalCount: null,
      });
    });

    it('첫 페이지와 함께 요청한 언어를 그대로 돌려준다', async () => {
      await insertArticle({ id: 'ko-only', publishAt: day(1), translations: [{ locale: 'ko' }] });

      const result = await getResolvedArticlesFirstPage({ locale: 'fr' });

      expect(result.resolvedLocale).toBe('fr');
      expect(result.page.items[0]?.title).toBe('ko-only ko');
    });
  });

  describe('태그 필터', () => {
    beforeEach(async () => {
      await testDatabase.database.insert(tags).values([
        { id: 'tag-react', slug: 'react' },
        { id: 'tag-empty', slug: 'empty' },
      ]);
      await insertArticle({ id: 'react-old', publishAt: day(1), translations: [{ locale: 'ko' }] });
      await insertArticle({ id: 'react-new', publishAt: day(3), translations: [{ locale: 'en' }] });
      await insertArticle({
        id: 'react-private',
        publishAt: day(4),
        translations: [{ locale: 'ko' }],
        visibility: 'private',
      });
      await insertArticle({ id: 'untagged', publishAt: day(2), translations: [{ locale: 'ko' }] });
      await testDatabase.database.insert(articleTags).values([
        { articleId: 'react-old', tagId: 'tag-react' },
        { articleId: 'react-new', tagId: 'tag-react' },
        { articleId: 'react-private', tagId: 'tag-react' },
      ]);
    });

    it('태그가 달린 공개 글만 최신순으로 돌려주고, 태그는 대소문자와 공백을 무시한다', async () => {
      const result = await getArticles({ locale: 'ko', tag: ' React ' });

      expect(result.items.map(item => [item.id, item.title])).toEqual([
        ['react-new', 'react-new en'],
        ['react-old', 'react-old ko'],
      ]);
      expect(result.totalCount).toBeNull();
    });

    it('태그 목록도 cursor로 이어 읽는다', async () => {
      const firstPage = await getArticles({ limit: 1, locale: 'ko', tag: 'react' });
      const secondPage = await getArticles({
        cursor: firstPage.nextCursor,
        limit: 1,
        locale: 'ko',
        tag: 'react',
      });

      expect(firstPage.items.map(item => item.id)).toEqual(['react-new']);
      expect(secondPage.items.map(item => item.id)).toEqual(['react-old']);
      expect(secondPage.nextCursor).toBeNull();
    });

    it.each(['missing', 'empty'])(
      '없는 태그나 글이 없는 태그(%s)는 빈 페이지를 돌려준다',
      async tag => {
        await expect(getArticles({ locale: 'ko', tag })).resolves.toEqual({
          items: [],
          nextCursor: null,
          totalCount: null,
        });
      },
    );

    it('검색어가 있으면 태그 필터는 무시하고 검색 결과를 돌려준다', async () => {
      const result = await getArticles({ locale: 'ko', query: 'untagged', tag: 'react' });

      expect(result.items.map(item => item.id)).toEqual(['untagged']);
    });
  });

  describe('검색', () => {
    it('제목에 맞은 글을 본문에만 맞은 글보다 앞에 두고, 전체 결과 수를 함께 돌려준다', async () => {
      await insertArticle({
        id: 'body-match',
        publishAt: day(3),
        translations: [{ content: 'react 훅 정리', locale: 'ko', title: '훅 정리' }],
      });
      await insertArticle({
        id: 'title-match',
        publishAt: day(1),
        translations: [{ content: '훅 정리', locale: 'ko', title: 'react 훅' }],
      });
      await insertArticle({
        id: 'unrelated',
        publishAt: day(2),
        translations: [{ content: 'vue 정리', locale: 'ko', title: 'vue' }],
      });

      const result = await getArticles({ locale: 'ko', query: 'React' });

      expect(result.items.map(item => item.id)).toEqual(['title-match', 'body-match']);
      expect(result.totalCount).toBe(2);
      expect(result.nextCursor).toBeNull();
    });

    it('검색 결과도 cursor로 이어 읽고, 첫 페이지의 전체 결과 수는 페이지 크기와 무관하다', async () => {
      for (let date = 1; date <= 3; date += 1) {
        await insertArticle({
          id: `react-${date}`,
          publishAt: day(date),
          translations: [{ content: 'react 정리', locale: 'ko', title: '같은 제목' }],
        });
      }

      const firstPage = await getArticles({ limit: 2, locale: 'ko', query: 'react' });
      const secondPage = await getArticles({
        cursor: firstPage.nextCursor,
        limit: 2,
        locale: 'ko',
        query: 'react',
      });

      expect(firstPage.items.map(item => item.id)).toEqual(['react-3', 'react-2']);
      expect(firstPage.totalCount).toBe(3);
      expect(firstPage.nextCursor).not.toBeNull();
      expect(secondPage.items.map(item => item.id)).toEqual(['react-1']);
      expect(secondPage.nextCursor).toBeNull();
    });

    it('비공개 글과 예약 글은 검색 결과에서 뺀다', async () => {
      await insertArticle({
        id: 'public',
        publishAt: day(1),
        translations: [{ content: 'react 정리', locale: 'ko' }],
      });
      await insertArticle({
        id: 'private',
        publishAt: day(2),
        translations: [{ content: 'react 정리', locale: 'ko' }],
        visibility: 'private',
      });
      await insertArticle({
        id: 'scheduled',
        publishAt: FUTURE,
        translations: [{ content: 'react 정리', locale: 'ko' }],
      });

      const result = await getArticles({ locale: 'ko', query: 'react' });

      expect(result.items.map(item => item.id)).toEqual(['public']);
      expect(result.totalCount).toBe(1);
    });

    it('여러 번역이 맞아도 글 하나당 요청 언어에 가장 가까운 번역 하나만 돌려준다', async () => {
      await insertArticle({
        id: 'multi',
        publishAt: day(1),
        translations: [
          { content: 'react 정리', locale: 'ko', title: '한국어 제목' },
          { content: 'react notes', locale: 'en', title: 'English title' },
        ],
      });

      const koResult = await getArticles({ locale: 'ko', query: 'react' });
      const enResult = await getArticles({ locale: 'en', query: 'react' });

      expect(koResult.items.map(item => item.title)).toEqual(['한국어 제목']);
      expect(enResult.items.map(item => item.title)).toEqual(['English title']);
      expect(koResult.totalCount).toBe(1);
    });

    it('띄어쓰기 없이 조사가 붙은 한국어 본문도 찾는다', async () => {
      await insertArticle({
        id: 'korean',
        publishAt: day(1),
        translations: [
          { content: '서버에서 렌더링을 끝낸다', locale: 'ko', title: '서버 컴포넌트' },
        ],
      });

      const result = await getArticles({ locale: 'ko', query: '렌더링' });

      expect(result.items.map(item => item.id)).toEqual(['korean']);
    });

    it('세 글자보다 짧은 검색어는 제목, 설명, 본문 어디에 들어 있어도 찾는다', async () => {
      await insertArticle({
        id: 'in-title',
        publishAt: day(3),
        translations: [{ locale: 'ko', title: '훅 사용법' }],
      });
      await insertArticle({
        id: 'in-description',
        publishAt: day(2),
        translations: [{ description: '커스텀 훅 모음', locale: 'ko', title: '모음' }],
      });
      await insertArticle({
        id: 'in-content',
        publishAt: day(1),
        translations: [{ content: '이 훅은', locale: 'ko', title: '본문' }],
      });
      await insertArticle({
        id: 'none',
        publishAt: day(4),
        translations: [{ content: '상태 관리', locale: 'ko', title: '상태' }],
      });

      const result = await getArticles({ locale: 'ko', query: '훅' });

      expect(result.items.map(item => item.id)).toEqual([
        'in-title',
        'in-description',
        'in-content',
      ]);
      expect(result.totalCount).toBe(3);
    });

    it('검색어의 %와 _는 와일드카드가 아니라 글자 그대로 찾는다', async () => {
      await insertArticle({
        id: 'percent',
        publishAt: day(2),
        translations: [{ locale: 'ko', title: '100% 정리' }],
      });
      await insertArticle({
        id: 'plain',
        publishAt: day(1),
        translations: [{ locale: 'ko', title: '정리' }],
      });

      const percent = await getArticles({ locale: 'ko', query: '%' });
      const underscore = await getArticles({ locale: 'ko', query: '_' });

      expect(percent.items.map(item => item.id)).toEqual(['percent']);
      expect(underscore.items).toEqual([]);
    });

    it('따옴표나 점 같은 기호가 든 검색어도 오류 없이 글자 그대로 찾는다', async () => {
      await insertArticle({
        id: 'nextjs',
        publishAt: day(1),
        translations: [{ content: 'Next.js로 "앱" 만들기', locale: 'ko', title: '시작' }],
      });

      await expect(getArticles({ locale: 'ko', query: 'next.js' })).resolves.toMatchObject({
        items: [{ id: 'nextjs' }],
      });
      await expect(getArticles({ locale: 'ko', query: '"앱" 만' })).resolves.toMatchObject({
        items: [{ id: 'nextjs' }],
      });
    });

    it('맞는 글이 없으면 빈 목록과 0건을 돌려준다', async () => {
      await insertArticle({ id: 'article', publishAt: day(1), translations: [{ locale: 'ko' }] });

      await expect(getArticles({ locale: 'ko', query: '없는검색어' })).resolves.toEqual({
        items: [],
        nextCursor: null,
        totalCount: 0,
      });
    });
  });
});
