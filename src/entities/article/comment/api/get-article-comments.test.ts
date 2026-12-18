// @vitest-environment node
import { unstable_cacheTag } from 'next/cache';
import { vi } from 'vitest';

import { getArticleComments } from '@/entities/article/comment/api/get-article-comments';
import { articleComments, articles } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const ARTICLE_ID = 'frontend';

/** 2026-03-06 00:MM 형태의 ISO 시각을 만듭니다. */
const at = (minute: number) => `2026-03-06T00:${String(minute).padStart(2, '0')}:00.000Z`;

type CommentSeed = {
  articleId?: string;
  content?: string;
  createdAt: string;
  deletedAt?: string | null;
  id: string;
  parentId?: string | null;
};

/** 부모를 먼저 넣어야 parent_id 참조가 걸리므로, 호출하는 쪽에서 루트 → 답글 순서로 넘깁니다. */
const insertComments = async (seeds: CommentSeed[]) => {
  await testDatabase.database.insert(articleComments).values(
    seeds.map(({ articleId = ARTICLE_ID, content, createdAt, deletedAt = null, id, parentId }) => ({
      articleId,
      authorName: `author-${id}`,
      content: content ?? `content-${id}`,
      createdAt,
      deletedAt,
      id,
      parentId: parentId ?? null,
      passwordHash: 'hashed-password',
      replyToAuthorName: parentId ? `author-${parentId}` : null,
      replyToCommentId: parentId ?? null,
      updatedAt: createdAt,
    })),
  );
};

describe('getArticleComments', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await testDatabase.database.insert(articles).values([
      { createdAt: at(0), id: ARTICLE_ID, publishAt: at(0), slug: 'frontend' },
      { createdAt: at(0), id: 'other', publishAt: at(0), slug: 'other' },
    ]);
  });

  afterEach(() => {
    testDatabase.sqlite.close();
    vi.clearAllMocks();
  });

  it('articleId가 비어 있으면 DB를 읽지 않고 빈 페이지를 돌려준다', async () => {
    const result = await getArticleComments({ articleId: '   ' });

    expect(result).toEqual({
      items: [],
      page: 1,
      pageSize: 10,
      sort: 'latest',
      totalCount: 0,
      totalPages: 0,
    });
    expect(unstable_cacheTag).not.toHaveBeenCalled();
  });

  it('루트 댓글과 대댓글을 묶고, 해당 글의 댓글만 돌려준다', async () => {
    await insertComments([
      { createdAt: at(0), id: 'root-1' },
      { articleId: 'other', createdAt: at(1), id: 'other-root' },
    ]);
    await insertComments([{ createdAt: at(2), id: 'reply-1', parentId: 'root-1' }]);

    const result = await getArticleComments({ articleId: ARTICLE_ID });

    expect(result.items.map(item => item.id)).toEqual(['root-1']);
    expect(result.items[0]?.replies.map(reply => reply.id)).toEqual(['reply-1']);
    expect(result.items[0]?.replies[0]).toMatchObject({
      parent_id: 'root-1',
      reply_to_author_name: 'author-root-1',
      reply_to_comment_id: 'root-1',
    });
    expect(result.totalCount).toBe(2);
    expect(vi.mocked(unstable_cacheTag).mock.calls.flat()).toEqual(
      expect.arrayContaining(['article-comments', `article-comments:${ARTICLE_ID}`]),
    );
  });

  it('돌려주는 댓글과 대댓글에 password_hash가 없다', async () => {
    await insertComments([{ createdAt: at(0), id: 'root-1' }]);
    await insertComments([{ createdAt: at(1), id: 'reply-1', parentId: 'root-1' }]);

    const result = await getArticleComments({ articleId: ARTICLE_ID, bypassCache: true });
    const [root] = result.items;

    expect(root).toBeDefined();
    expect(root).not.toHaveProperty('password_hash');
    expect(root?.replies[0]).not.toHaveProperty('password_hash');
  });

  it('latest는 루트를 최신순, oldest는 오래된 순으로 두고 대댓글은 항상 오래된 순이다', async () => {
    await insertComments([
      { createdAt: at(0), id: 'root-old' },
      { createdAt: at(10), id: 'root-new' },
    ]);
    await insertComments([
      { createdAt: at(5), id: 'reply-late', parentId: 'root-old' },
      { createdAt: at(1), id: 'reply-early', parentId: 'root-old' },
    ]);

    const latest = await getArticleComments({ articleId: ARTICLE_ID, sort: 'latest' });
    const oldest = await getArticleComments({ articleId: ARTICLE_ID, sort: 'oldest' });

    expect(latest.sort).toBe('latest');
    expect(latest.items.map(item => item.id)).toEqual(['root-new', 'root-old']);
    expect(oldest.sort).toBe('oldest');
    expect(oldest.items.map(item => item.id)).toEqual(['root-old', 'root-new']);
    expect(oldest.items[0]?.replies.map(reply => reply.id)).toEqual(['reply-early', 'reply-late']);
  });

  it('삭제된 루트는 남은 답글이 없으면 빼고, 그 결과로 페이지를 계산한다', async () => {
    await insertComments([
      { createdAt: at(0), id: 'root-1' },
      { createdAt: at(1), deletedAt: at(2), id: 'root-deleted' },
    ]);

    const result = await getArticleComments({ articleId: ARTICLE_ID, page: 3, pageSize: 1 });

    expect(result.items.map(item => item.id)).toEqual(['root-1']);
    expect(result.page).toBe(1);
    expect(result.totalCount).toBe(1);
    expect(result.totalPages).toBe(1);
  });

  it('삭제된 루트라도 남은 답글이 있으면 스레드를 유지한다', async () => {
    await insertComments([{ createdAt: at(0), deletedAt: at(3), id: 'root-deleted' }]);
    await insertComments([{ createdAt: at(1), id: 'reply-1', parentId: 'root-deleted' }]);

    const result = await getArticleComments({ articleId: ARTICLE_ID });

    expect(result.items.map(item => item.id)).toEqual(['root-deleted']);
    expect(result.items[0]?.deleted_at).toBe(at(3));
    expect(result.items[0]?.replies.map(reply => reply.id)).toEqual(['reply-1']);
  });

  it('삭제된 대댓글은 목록과 개수에서 빠지고, 답글이 전부 삭제된 삭제 루트도 빠진다', async () => {
    await insertComments([
      { createdAt: at(0), id: 'root-1' },
      { createdAt: at(1), deletedAt: at(9), id: 'root-deleted' },
    ]);
    await insertComments([
      { createdAt: at(2), id: 'reply-alive', parentId: 'root-1' },
      { createdAt: at(3), deletedAt: at(4), id: 'reply-deleted', parentId: 'root-1' },
      { createdAt: at(5), deletedAt: at(6), id: 'reply-of-deleted', parentId: 'root-deleted' },
    ]);

    const result = await getArticleComments({ articleId: ARTICLE_ID });

    expect(result.items.map(item => item.id)).toEqual(['root-1']);
    expect(result.items[0]?.replies.map(reply => reply.id)).toEqual(['reply-alive']);
    expect(result.totalCount).toBe(2);
  });

  it('답글까지 센 화면 엔트리 수로 페이지를 나누되 스레드를 쪼개지 않는다', async () => {
    await insertComments([
      { createdAt: at(0), id: 'root-1' },
      { createdAt: at(30), id: 'root-2' },
    ]);
    await insertComments(
      Array.from({ length: 9 }, (_, index) => ({
        createdAt: at(index + 1),
        id: `reply-${index + 1}`,
        parentId: 'root-1',
      })),
    );

    const firstPage = await getArticleComments({
      articleId: ARTICLE_ID,
      page: 1,
      pageSize: 10,
      sort: 'oldest',
    });
    const secondPage = await getArticleComments({
      articleId: ARTICLE_ID,
      page: 2,
      pageSize: 10,
      sort: 'oldest',
    });

    expect(firstPage.totalCount).toBe(11);
    expect(firstPage.totalPages).toBe(2);
    expect(firstPage.items.map(item => item.id)).toEqual(['root-1']);
    expect(firstPage.items[0]?.replies).toHaveLength(9);
    expect(secondPage.page).toBe(2);
    expect(secondPage.items.map(item => item.id)).toEqual(['root-2']);
  });

  it('한 스레드가 pageSize보다 커도 잘리지 않고 한 페이지를 차지한다', async () => {
    await insertComments([{ createdAt: at(0), id: 'root-1' }]);
    await insertComments([
      { createdAt: at(1), id: 'reply-1', parentId: 'root-1' },
      { createdAt: at(2), id: 'reply-2', parentId: 'root-1' },
    ]);

    const result = await getArticleComments({ articleId: ARTICLE_ID, pageSize: 2 });

    expect(result.totalPages).toBe(1);
    expect(result.items[0]?.replies).toHaveLength(2);
  });

  it('bypassCache가 true면 cacheTag를 거치지 않고 DB를 바로 읽는다', async () => {
    await insertComments([{ createdAt: at(0), id: 'root-1' }]);

    const result = await getArticleComments({ articleId: ARTICLE_ID, bypassCache: true });

    expect(result.items.map(item => item.id)).toEqual(['root-1']);
    expect(unstable_cacheTag).not.toHaveBeenCalled();
  });
});
