// @vitest-environment node

import { scryptSync } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { vi } from 'vitest';

import {
  createArticleComment,
  deleteArticleComment,
  updateArticleComment,
} from '@/entities/article/comment/api/mutate-article-comment';
import { ARTICLE_COMMENT_ERROR_CODE } from '@/entities/article/comment/error';
import { hashGuestbookPassword } from '@/entities/guestbook/model/password';
import { articleComments, articles } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const ARTICLE_ID = 'frontend';
const OLD_TIME = '2026-03-07T00:00:00.000Z';

type CommentSeed = {
  articleId?: string;
  id: string;
  parentId?: string | null;
};

/** 수정 시각을 과거로 둬서, 고친 뒤 시각이 바뀌었는지 비교할 수 있게 넣습니다. */
const insertComment = async ({ articleId = ARTICLE_ID, id, parentId = null }: CommentSeed) => {
  await testDatabase.database.insert(articleComments).values({
    articleId,
    authorName: `author-${id}`,
    content: `content-${id}`,
    createdAt: OLD_TIME,
    id,
    parentId,
    passwordHash: hashGuestbookPassword('1234'),
    replyToAuthorName: parentId ? `author-${parentId}` : null,
    replyToCommentId: parentId,
    updatedAt: OLD_TIME,
  });
};

const readComment = (id: string) =>
  testDatabase.database.select().from(articleComments).where(eq(articleComments.id, id)).get();

const baseInput = {
  articleId: ARTICLE_ID,
  authorName: 'guest',
  content: 'hello',
  password: '1234',
};

beforeEach(async () => {
  testDatabase.sqlite.close();
  testDatabase = createTestDatabase();
  await testDatabase.database.insert(articles).values([
    { createdAt: OLD_TIME, id: ARTICLE_ID, publishAt: OLD_TIME, slug: 'frontend' },
    { createdAt: OLD_TIME, id: 'other', publishAt: OLD_TIME, slug: 'other' },
  ]);
});

describe('createArticleComment', () => {
  it('루트 댓글을 새 id로 저장하고, 응답에는 비밀번호 해시를 싣지 않는다', async () => {
    const created = await createArticleComment({
      ...baseInput,
      authorBlogUrl: 'https://example.com',
    });

    expect(created).toMatchObject({
      article_id: ARTICLE_ID,
      author_blog_url: 'https://example.com/',
      parent_id: null,
      reply_to_comment_id: null,
    });
    expect(created).not.toHaveProperty('password_hash');
    expect((await readComment(created.id))?.passwordHash).toMatch(
      /^v2:test:[0-9a-f]{32}:[0-9a-f]{128}$/,
    );
  });

  it('답글의 답글은 루트 아래에 두고, 답한 사람 이름을 남긴다', async () => {
    await insertComment({ id: 'root-1' });
    await insertComment({ id: 'reply-1', parentId: 'root-1' });

    const created = await createArticleComment({
      ...baseInput,
      parentId: 'root-1',
      replyToCommentId: 'reply-1',
    });

    expect(created).toMatchObject({
      parent_id: 'root-1',
      reply_to_author_name: 'author-reply-1',
      reply_to_comment_id: 'reply-1',
    });
  });

  it('답글의 parentId는 반드시 루트 댓글이어야 한다', async () => {
    await insertComment({ id: 'root-1' });
    await insertComment({ id: 'reply-1', parentId: 'root-1' });

    await expect(createArticleComment({ ...baseInput, parentId: 'reply-1' })).rejects.toThrow(
      'parentId must reference a root comment',
    );
  });

  it('다른 글의 댓글이나 다른 스레드의 답글에는 답할 수 없다', async () => {
    await insertComment({ articleId: 'other', id: 'other-root' });
    await insertComment({ id: 'root-1' });
    await insertComment({ id: 'root-2' });
    await insertComment({ id: 'reply-2', parentId: 'root-2' });

    await expect(
      createArticleComment({ ...baseInput, parentId: 'other-root' }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.parentCommentArticleMismatch });
    await expect(
      createArticleComment({ ...baseInput, parentId: 'root-1', replyToCommentId: 'reply-2' }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.replyTargetMismatch });
  });

  it('지운 댓글에는 답할 수 없다', async () => {
    await insertComment({ id: 'root-1' });
    await deleteArticleComment({ articleId: ARTICLE_ID, commentId: 'root-1', password: '1234' });

    await expect(createArticleComment({ ...baseInput, parentId: 'root-1' })).rejects.toMatchObject({
      code: ARTICLE_COMMENT_ERROR_CODE.commentNotFound,
    });
  });

  it('비밀번호가 없으면 등록에 실패한다', async () => {
    await expect(createArticleComment({ ...baseInput, password: ' ' })).rejects.toThrow(
      'password is required',
    );
  });

  it('위험한 블로그 URL은 저장하지 않도록 등록을 거부한다', async () => {
    await expect(
      createArticleComment({ ...baseInput, authorBlogUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow('authorBlogUrl must be a valid http/https URL');
  });

  it('없는 글에는 댓글을 저장하지 않는다', async () => {
    await expect(
      createArticleComment({ ...baseInput, articleId: 'missing' }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.createFailed });
  });
});

describe('댓글 수정·삭제', () => {
  it('비밀번호가 맞으면 본문과 수정 시각을 바꾼 결과를 돌려준다', async () => {
    await insertComment({ id: 'root-1' });

    const updated = await updateArticleComment({
      articleId: ARTICLE_ID,
      commentId: 'root-1',
      content: ' edited ',
      password: '1234',
    });

    expect(updated.content).toBe('edited');
    expect(updated.updated_at > OLD_TIME).toBe(true);
    expect(updated).not.toHaveProperty('password_hash');
  });

  it('비밀번호가 틀리면 고치지도 지우지도 않는다', async () => {
    await insertComment({ id: 'root-1' });

    await expect(
      updateArticleComment({
        articleId: ARTICLE_ID,
        commentId: 'root-1',
        content: 'edited',
        password: 'wrong',
      }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.invalidPassword });
    await expect(
      deleteArticleComment({ articleId: ARTICLE_ID, commentId: 'root-1', password: 'wrong' }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.invalidPassword });

    const stored = await readComment('root-1');
    expect(stored?.content).toBe('content-root-1');
    expect(stored?.deletedAt).toBeNull();
  });

  it('Supabase 시절 해시로도 고칠 수 있고, 그때 해시를 지금 방식으로 바꾼다', async () => {
    await insertComment({ id: 'root-1' });
    const salt = '00112233445566778899aabbccddeeff';
    const derivedKey = scryptSync('legacy-pass', salt, 64, {
      N: 2 ** 14,
      maxmem: 64 * 1024 * 1024,
      p: 1,
      r: 8,
    }).toString('hex');
    await testDatabase.database
      .update(articleComments)
      .set({ passwordHash: `${salt}:${derivedKey}` })
      .where(eq(articleComments.id, 'root-1'));

    await updateArticleComment({
      articleId: ARTICLE_ID,
      commentId: 'root-1',
      content: 'edited',
      password: 'legacy-pass',
    });

    expect((await readComment('root-1'))?.passwordHash).toMatch(/^v2:test:/);
  });

  it('다른 글 주소로는 고칠 수 없다', async () => {
    await insertComment({ id: 'root-1' });

    await expect(
      updateArticleComment({
        articleId: 'other',
        commentId: 'root-1',
        content: 'edited',
        password: '1234',
      }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.commentArticleMismatch });
  });

  it('삭제는 지운 시각만 남기고, 지운 댓글은 다시 찾지 못한다', async () => {
    await insertComment({ id: 'root-1' });
    await insertComment({ id: 'reply-1', parentId: 'root-1' });

    await expect(
      deleteArticleComment({ articleId: ARTICLE_ID, commentId: 'reply-1', password: '1234' }),
    ).resolves.toEqual({ articleId: ARTICLE_ID, id: 'reply-1', parentId: 'root-1' });
    expect((await readComment('reply-1'))?.deletedAt).not.toBeNull();

    await expect(
      deleteArticleComment({ articleId: ARTICLE_ID, commentId: 'reply-1', password: '1234' }),
    ).rejects.toMatchObject({ code: ARTICLE_COMMENT_ERROR_CODE.commentNotFound });
  });
});
