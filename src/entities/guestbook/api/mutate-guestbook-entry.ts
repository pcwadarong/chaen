import { and, eq, isNull } from 'drizzle-orm';

import {
  createGuestbookError,
  GUESTBOOK_ERROR_CODE,
} from '@/entities/guestbook/model/guestbook-error';
import {
  hashGuestbookPassword,
  needsGuestbookPasswordRehash,
  verifyGuestbookPassword,
} from '@/entities/guestbook/model/password';
import type { GuestbookEntry, GuestbookEntryRow } from '@/entities/guestbook/model/types';
import { getDb } from '@/shared/lib/db/client';
import { guestbookEntries, nowIso } from '@/shared/lib/db/schema';

import 'server-only';

const isAdminAuthoredEntry = (entry: GuestbookEntryRow) => Boolean(entry.is_admin_author);
type CreateGuestbookEntryInput = {
  authorBlogUrl?: string | null;
  authorName: string;
  content: string;
  isAdminAuthor?: boolean;
  isSecret: boolean;
  parentId?: string | null;
  password?: string;
};

type UpdateGuestbookEntryInput = {
  content: string;
  entryId: string;
  isAdminActor?: boolean;
  password: string;
};

type DeleteGuestbookEntryInput = {
  entryId: string;
  isAdminActor?: boolean;
  password: string;
};

type VerifyGuestbookSecretInput = {
  entryId: string;
  password: string;
};

/** 비밀번호 검증에 해시가 필요해서, 쓰기 쪽은 해시까지 읽습니다. 응답에서는 `toPublicEntry`가 뺍니다. */
const entryRowColumns = {
  author_blog_url: guestbookEntries.authorBlogUrl,
  author_name: guestbookEntries.authorName,
  content: guestbookEntries.content,
  created_at: guestbookEntries.createdAt,
  deleted_at: guestbookEntries.deletedAt,
  id: guestbookEntries.id,
  is_admin_author: guestbookEntries.isAdminAuthor,
  is_secret: guestbookEntries.isSecret,
  parent_id: guestbookEntries.parentId,
  password_hash: guestbookEntries.passwordHash,
  updated_at: guestbookEntries.updatedAt,
} satisfies Record<keyof GuestbookEntryRow, unknown>;

/**
 * API 응답에 노출 가능한 공개 타입으로 변환합니다.
 */
const toPublicEntry = (entry: GuestbookEntryRow, revealSecret: boolean): GuestbookEntry => {
  const { password_hash: _passwordHash, ...publicEntry } = entry;
  if (!entry.is_secret || revealSecret) {
    return {
      ...publicEntry,
      is_admin_author: isAdminAuthoredEntry(entry),
      is_content_masked: false,
    };
  }

  return {
    ...publicEntry,
    content: '',
    is_admin_author: isAdminAuthoredEntry(entry),
    is_content_masked: true,
  };
};

/**
 * 작성 payload를 최소 요구사항에 맞게 정규화합니다.
 */
const normalizeCreateInput = (input: CreateGuestbookEntryInput) => {
  const authorName = input.authorName.trim();
  const content = input.content.trim();
  const password = input.password?.trim() ?? '';
  const authorBlogUrl = input.authorBlogUrl?.trim() || null;
  const parentId = input.parentId?.trim() || null;
  const isAdminAuthor = Boolean(input.isAdminAuthor);
  if (!authorName) throw createGuestbookError(GUESTBOOK_ERROR_CODE.nameRequired);
  if (!content) throw createGuestbookError(GUESTBOOK_ERROR_CODE.contentRequired);
  if (content.length > 3000) throw createGuestbookError(GUESTBOOK_ERROR_CODE.contentTooLong);
  if (!isAdminAuthor && !password)
    throw createGuestbookError(GUESTBOOK_ERROR_CODE.passwordRequired);

  return {
    authorBlogUrl,
    authorName,
    content,
    isSecret: input.isSecret,
    isAdminAuthor,
    parentId,
    password,
  };
};

/**
 * 입력 비밀번호와 DB에 저장된 비밀번호 해시를 검증합니다.
 */
const assertPasswordMatches = async (password: string, row: GuestbookEntryRow) => {
  const plainText = password.trim();
  const isValid = verifyGuestbookPassword(plainText, row.password_hash);
  if (!isValid) throw createGuestbookError(GUESTBOOK_ERROR_CODE.invalidPassword);

  await upgradePasswordHash(plainText, row.password_hash);
};

/**
 * Supabase 시절 해시를 확인에 성공한 김에 지금 방식으로 바꿉니다.
 * 관리자 비밀 답글은 원글 해시를 그대로 물려받아서, 같은 해시를 가진 행을 한 번에 바꿉니다.
 * 바꾸기에 실패해도 옛 해시로 계속 확인되므로 요청은 그대로 진행합니다.
 */
const upgradePasswordHash = async (plainText: string, storedHash: string | null) => {
  if (!storedHash || !needsGuestbookPasswordRehash(storedHash)) return;

  try {
    await getDb()
      .update(guestbookEntries)
      .set({ passwordHash: hashGuestbookPassword(plainText) })
      .where(eq(guestbookEntries.passwordHash, storedHash));
  } catch (error) {
    console.error('[guestbook] 비밀번호 해시 교체 실패', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

/**
 * 삭제되지 않은 글 한 건을 해시와 함께 읽습니다.
 *
 * @param entryId - 읽을 글 id
 * @returns 글 행, 없거나 삭제됐으면 undefined
 */
const readActiveEntry = (entryId: string): Promise<GuestbookEntryRow | undefined> =>
  getDb()
    .select(entryRowColumns)
    .from(guestbookEntries)
    .where(and(eq(guestbookEntries.id, entryId), isNull(guestbookEntries.deletedAt)))
    .get();

/**
 * 비밀번호 기반으로 단일 글을 수정합니다.
 */
export const updateGuestbookEntry = async ({
  content,
  entryId,
  isAdminActor = false,
  password,
}: UpdateGuestbookEntryInput): Promise<GuestbookEntry> => {
  const normalizedEntryId = entryId.trim();
  const normalizedContent = content.trim();
  if (!normalizedEntryId) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryIdRequired);
  if (!normalizedContent) throw createGuestbookError(GUESTBOOK_ERROR_CODE.contentRequired);
  if (normalizedContent.length > 3000)
    throw createGuestbookError(GUESTBOOK_ERROR_CODE.contentTooLong);

  const currentRow = await readActiveEntry(normalizedEntryId);
  if (!currentRow) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryNotFound);
  if (isAdminAuthoredEntry(currentRow) && !isAdminActor) {
    throw createGuestbookError(GUESTBOOK_ERROR_CODE.adminAuthRequired);
  }
  if (!isAdminActor) {
    await assertPasswordMatches(password, currentRow);
  }

  // RETURNING은 AFTER 트리거가 바꾼 값을 돌려주지 않아서 updated_at을 여기서 같이 씁니다.
  // 검증과 수정 사이에 지워진 글은 deleted_at 조건으로 건너뛰고 없는 글로 처리합니다.
  const updated = await getDb()
    .update(guestbookEntries)
    .set({ content: normalizedContent, updatedAt: nowIso })
    .where(and(eq(guestbookEntries.id, normalizedEntryId), isNull(guestbookEntries.deletedAt)))
    .returning(entryRowColumns)
    .get();

  if (!updated) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryNotFound);

  return toPublicEntry(updated, true);
};

/**
 * 비밀번호 기반으로 단일 글을 소프트 삭제합니다.
 */
export const deleteGuestbookEntry = async ({
  entryId,
  isAdminActor = false,
  password,
}: DeleteGuestbookEntryInput): Promise<{ id: string; parentId: string | null }> => {
  const normalizedEntryId = entryId.trim();
  if (!normalizedEntryId) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryIdRequired);

  const currentRow = await readActiveEntry(normalizedEntryId);
  if (!currentRow) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryNotFound);
  if (isAdminAuthoredEntry(currentRow) && !isAdminActor) {
    throw createGuestbookError(GUESTBOOK_ERROR_CODE.adminAuthRequired);
  }
  if (!isAdminActor) {
    await assertPasswordMatches(password, currentRow);
  }

  await getDb()
    .update(guestbookEntries)
    .set({ deletedAt: nowIso })
    .where(and(eq(guestbookEntries.id, normalizedEntryId), isNull(guestbookEntries.deletedAt)));

  return { id: normalizedEntryId, parentId: currentRow.parent_id };
};

/**
 * 비밀글 본문 열람을 위한 비밀번호 검증을 수행합니다.
 */
export const verifyGuestbookSecret = async ({
  entryId,
  password,
}: VerifyGuestbookSecretInput): Promise<GuestbookEntry> => {
  const normalizedEntryId = entryId.trim();
  if (!normalizedEntryId) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryIdRequired);

  const row = await readActiveEntry(normalizedEntryId);
  if (!row) throw createGuestbookError(GUESTBOOK_ERROR_CODE.entryNotFound);
  await assertPasswordMatches(password, row);

  return toPublicEntry(row, true);
};

/**
 * 신규 방명록(원댓글/대댓글)을 생성합니다.
 */
export const createGuestbookEntry = async (
  input: CreateGuestbookEntryInput,
): Promise<GuestbookEntry> => {
  const normalized = normalizeCreateInput(input);
  let passwordHash: string | null = null;

  if (!normalized.isAdminAuthor && normalized.password) {
    passwordHash = hashGuestbookPassword(normalized.password);
  }

  if (normalized.parentId && normalized.isAdminAuthor && normalized.isSecret) {
    const parentRow = await readActiveEntry(normalized.parentId);
    if (!parentRow) throw createGuestbookError(GUESTBOOK_ERROR_CODE.parentEntryNotFound);
    if (!parentRow.password_hash) {
      throw createGuestbookError(GUESTBOOK_ERROR_CODE.parentPasswordMissing);
    }

    passwordHash = parentRow.password_hash;
  }

  try {
    const created = await getDb()
      .insert(guestbookEntries)
      .values({
        authorBlogUrl: normalized.authorBlogUrl,
        authorName: normalized.authorName,
        content: normalized.content,
        id: crypto.randomUUID(),
        isAdminAuthor: normalized.isAdminAuthor,
        isSecret: normalized.isSecret,
        parentId: normalized.parentId,
        passwordHash,
      })
      .returning(entryRowColumns)
      .get();

    return toPublicEntry(created, normalized.isAdminAuthor);
  } catch (error) {
    throw createGuestbookError(
      GUESTBOOK_ERROR_CODE.createFailed,
      error instanceof Error ? error.message : 'unknown error',
    );
  }
};
