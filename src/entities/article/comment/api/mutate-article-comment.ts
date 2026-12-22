import { and, eq, isNull } from 'drizzle-orm';

import {
  ARTICLE_COMMENT_ERROR_CODE,
  createArticleCommentError,
} from '@/entities/article/comment/error';
import type { ArticleComment, ArticleCommentRow } from '@/entities/article/comment/model';
import {
  hashGuestbookPassword,
  needsGuestbookPasswordRehash,
  verifyGuestbookPassword,
} from '@/entities/guestbook/model/password';
import { getDb } from '@/shared/lib/db/client';
import { articleComments, nowIso } from '@/shared/lib/db/schema';
import { normalizeHttpUrl } from '@/shared/lib/url/normalize-http-url';

import 'server-only';

type CreateArticleCommentInput = {
  articleId: string;
  authorBlogUrl?: string | null;
  authorName: string;
  content: string;
  parentId?: string | null;
  password: string;
  replyToCommentId?: string | null;
};

type UpdateArticleCommentInput = {
  articleId: string;
  commentId: string;
  content: string;
  password: string;
};

type DeleteArticleCommentInput = {
  articleId: string;
  commentId: string;
  password: string;
};

/** 비밀번호 검증에 해시가 필요해서, 쓰기 쪽은 해시까지 읽습니다. 응답에서는 `toPublicArticleComment`가 뺍니다. */
const commentRowColumns = {
  article_id: articleComments.articleId,
  author_blog_url: articleComments.authorBlogUrl,
  author_name: articleComments.authorName,
  content: articleComments.content,
  created_at: articleComments.createdAt,
  deleted_at: articleComments.deletedAt,
  id: articleComments.id,
  parent_id: articleComments.parentId,
  password_hash: articleComments.passwordHash,
  reply_to_author_name: articleComments.replyToAuthorName,
  reply_to_comment_id: articleComments.replyToCommentId,
  updated_at: articleComments.updatedAt,
} satisfies Record<keyof ArticleCommentRow, unknown>;

/** 지우지 않은 댓글 한 건을 고르는 조건입니다. */
const activeCommentWhere = (commentId: string) =>
  and(eq(articleComments.id, commentId), isNull(articleComments.deletedAt));

/**
 * API 응답용 공개 타입으로 변환합니다.
 */
const toPublicArticleComment = (comment: ArticleCommentRow): ArticleComment => {
  const { password_hash: _passwordHash, ...publicComment } = comment;

  return publicComment;
};

/**
 * 비밀번호 일치 여부를 검증합니다.
 */
const assertPasswordMatches = async (password: string, row: ArticleCommentRow) => {
  const plainText = password.trim();
  const isValid = verifyGuestbookPassword(plainText, row.password_hash);
  if (!isValid) throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.invalidPassword);

  await upgradePasswordHash(row.id, plainText, row.password_hash);
};

/**
 * Supabase 시절 해시를 확인에 성공한 김에 지금 방식으로 바꿉니다.
 * 바꾸기에 실패해도 옛 해시로 계속 확인되므로 요청은 그대로 진행합니다.
 */
const upgradePasswordHash = async (
  commentId: string,
  plainText: string,
  storedHash: string | null,
) => {
  if (!storedHash || !needsGuestbookPasswordRehash(storedHash)) return;

  try {
    await getDb()
      .update(articleComments)
      .set({ passwordHash: hashGuestbookPassword(plainText) })
      .where(eq(articleComments.id, commentId));
  } catch (error) {
    console.error('[article-comments] 비밀번호 해시 교체 실패', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

/**
 * 삭제되지 않은 댓글 한 건을 해시와 함께 읽습니다.
 *
 * @param commentId - 읽을 댓글 id
 * @returns 댓글 행
 * @throws 없거나 삭제된 댓글이면 commentNotFound
 */
const readActiveComment = async (commentId: string): Promise<ArticleCommentRow> => {
  const row = await getDb()
    .select(commentRowColumns)
    .from(articleComments)
    .where(activeCommentWhere(commentId))
    .get();

  if (!row) throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.commentNotFound);

  return row;
};

/**
 * 신규 댓글 payload를 정규화합니다.
 */
const normalizeCreateInput = (input: CreateArticleCommentInput) => {
  const articleId = input.articleId.trim();
  const authorName = input.authorName.trim();
  const content = input.content.trim();
  const password = input.password.trim();
  const rawAuthorBlogUrl = input.authorBlogUrl?.trim() || null;
  const parentId = input.parentId?.trim() || null;
  const replyToCommentId = input.replyToCommentId?.trim() || null;

  if (!articleId) throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.articleIdRequired);
  if (!authorName) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.authorNameRequired);
  }
  if (!content) throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.contentRequired);
  if (content.length > 3000) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.contentTooLong);
  }
  if (!password) throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.passwordRequired);
  if (!parentId && replyToCommentId)
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.invalidParentReference);

  const authorBlogUrl = rawAuthorBlogUrl ? normalizeHttpUrl(rawAuthorBlogUrl) : null;
  if (rawAuthorBlogUrl && !authorBlogUrl) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.invalidAuthorBlogUrl);
  }

  return {
    articleId,
    authorBlogUrl,
    authorName,
    content,
    parentId,
    password,
    replyToCommentId,
  };
};

/**
 * 신규 아티클 댓글을 생성합니다.
 */
export const createArticleComment = async (
  input: CreateArticleCommentInput,
): Promise<ArticleComment> => {
  const normalized = normalizeCreateInput(input);

  let parentId: string | null = null;
  let replyToCommentId: string | null = null;
  let replyToAuthorName: string | null = null;

  if (normalized.parentId) {
    const parentRow = await readActiveComment(normalized.parentId);

    if (parentRow.article_id !== normalized.articleId) {
      throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.parentCommentArticleMismatch);
    }
    if (parentRow.parent_id) {
      throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.invalidParentReference);
    }

    const targetCommentId = normalized.replyToCommentId ?? normalized.parentId;
    const targetRow = await readActiveComment(targetCommentId);
    const isTargetInThread = targetRow.id === parentRow.id || targetRow.parent_id === parentRow.id;

    if (targetRow.article_id !== normalized.articleId || !isTargetInThread) {
      throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.replyTargetMismatch);
    }

    parentId = parentRow.id;
    replyToCommentId = targetRow.id;
    replyToAuthorName = targetRow.author_name;
  }

  try {
    const created = await getDb()
      .insert(articleComments)
      .values({
        articleId: normalized.articleId,
        authorBlogUrl: normalized.authorBlogUrl,
        authorName: normalized.authorName,
        content: normalized.content,
        id: crypto.randomUUID(),
        parentId,
        passwordHash: hashGuestbookPassword(normalized.password),
        replyToAuthorName,
        replyToCommentId,
      })
      .returning(commentRowColumns)
      .get();

    return toPublicArticleComment(created);
  } catch (error) {
    throw createArticleCommentError(
      ARTICLE_COMMENT_ERROR_CODE.createFailed,
      error instanceof Error ? error.message : 'unknown error',
    );
  }
};

/**
 * 비밀번호 기반으로 댓글을 수정합니다.
 */
export const updateArticleComment = async ({
  articleId,
  commentId,
  content,
  password,
}: UpdateArticleCommentInput): Promise<ArticleComment> => {
  const normalizedArticleId = articleId.trim();
  const normalizedCommentId = commentId.trim();
  const normalizedContent = content.trim();

  if (!normalizedArticleId) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.articleIdRequired);
  }
  if (!normalizedCommentId) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.commentIdRequired);
  }
  if (!normalizedContent) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.contentRequired);
  }
  if (normalizedContent.length > 3000) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.contentTooLong);
  }

  const currentRow = await readActiveComment(normalizedCommentId);
  if (currentRow.article_id !== normalizedArticleId)
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.commentArticleMismatch);
  await assertPasswordMatches(password, currentRow);

  // RETURNING은 AFTER 트리거가 바꾼 값을 돌려주지 않아서 updated_at을 여기서 같이 씁니다.
  const updated = await getDb()
    .update(articleComments)
    .set({ content: normalizedContent, updatedAt: nowIso })
    .where(activeCommentWhere(normalizedCommentId))
    .returning(commentRowColumns)
    .get();

  if (!updated) throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.commentNotFound);

  return toPublicArticleComment(updated);
};

/**
 * 비밀번호 기반으로 댓글을 소프트 삭제합니다.
 */
export const deleteArticleComment = async ({
  articleId,
  commentId,
  password,
}: DeleteArticleCommentInput): Promise<{
  articleId: string;
  id: string;
  parentId: string | null;
}> => {
  const normalizedArticleId = articleId.trim();
  const normalizedCommentId = commentId.trim();

  if (!normalizedArticleId) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.articleIdRequired);
  }
  if (!normalizedCommentId) {
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.commentIdRequired);
  }

  const currentRow = await readActiveComment(normalizedCommentId);
  if (currentRow.article_id !== normalizedArticleId)
    throw createArticleCommentError(ARTICLE_COMMENT_ERROR_CODE.commentArticleMismatch);
  await assertPasswordMatches(password, currentRow);

  await getDb()
    .update(articleComments)
    .set({ deletedAt: nowIso })
    .where(activeCommentWhere(normalizedCommentId));

  return {
    articleId: normalizedArticleId,
    id: normalizedCommentId,
    parentId: currentRow.parent_id,
  };
};
