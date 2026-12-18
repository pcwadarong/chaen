// @vitest-environment node

import { scryptSync } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { vi } from 'vitest';

import {
  createGuestbookEntry,
  deleteGuestbookEntry,
  updateGuestbookEntry,
  verifyGuestbookSecret,
} from '@/entities/guestbook/api/mutate-guestbook-entry';
import { GUESTBOOK_ERROR_CODE } from '@/entities/guestbook/model/guestbook-error';
import { hashGuestbookPassword } from '@/entities/guestbook/model/password';
import { guestbookEntries } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const OLD_TIME = '2026-03-05T00:00:00.000Z';

type EntrySeed = {
  id: string;
  isAdminAuthor?: boolean;
  isSecret?: boolean;
  parentId?: string | null;
  passwordHash?: string | null;
};

/** 수정 시각을 과거로 둬서, 고친 뒤 시각이 바뀌었는지 비교할 수 있게 넣습니다. */
const insertEntry = async ({
  id,
  isAdminAuthor = false,
  isSecret = false,
  parentId = null,
  passwordHash = hashGuestbookPassword('1234'),
}: EntrySeed) => {
  await testDatabase.database.insert(guestbookEntries).values({
    authorName: `author-${id}`,
    content: `content-${id}`,
    createdAt: OLD_TIME,
    id,
    isAdminAuthor,
    isSecret,
    parentId,
    passwordHash,
    updatedAt: OLD_TIME,
  });
};

const readEntry = (id: string) =>
  testDatabase.database.select().from(guestbookEntries).where(eq(guestbookEntries.id, id)).get();

beforeEach(() => {
  testDatabase.sqlite.close();
  testDatabase = createTestDatabase();
});

describe('createGuestbookEntry', () => {
  it('새 id로 저장하고, 응답에는 비밀번호 해시를 싣지 않는다', async () => {
    const created = await createGuestbookEntry({
      authorName: ' guest ',
      content: ' hello ',
      isSecret: false,
      password: '1234',
    });

    expect(created).toMatchObject({
      author_name: 'guest',
      content: 'hello',
      is_admin_author: false,
      is_content_masked: false,
    });
    expect(created).not.toHaveProperty('password_hash');

    const stored = await readEntry(created.id);
    expect(stored?.passwordHash).toMatch(/^v2:test:[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  it('관리자 비밀 답댓글은 원댓글의 비밀번호 해시를 물려받는다', async () => {
    await insertEntry({ id: 'parent-1', isSecret: true, passwordHash: 'parent-hash' });

    const reply = await createGuestbookEntry({
      authorName: 'admin',
      content: 'secret reply',
      isAdminAuthor: true,
      isSecret: true,
      parentId: 'parent-1',
    });

    expect((await readEntry(reply.id))?.passwordHash).toBe('parent-hash');
  });

  it('관리자 비밀 답댓글은 원댓글이 없으면 만들지 않는다', async () => {
    await expect(
      createGuestbookEntry({
        authorName: 'admin',
        content: 'secret reply',
        isAdminAuthor: true,
        isSecret: true,
        parentId: 'missing',
      }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.parentEntryNotFound });
  });

  it('관리자 공개 답댓글은 비밀번호 해시를 비워 둔다', async () => {
    await insertEntry({ id: 'parent-1' });

    const reply = await createGuestbookEntry({
      authorName: 'admin',
      content: 'public reply',
      isAdminAuthor: true,
      isSecret: false,
      parentId: 'parent-1',
    });

    expect((await readEntry(reply.id))?.passwordHash).toBeNull();
  });

  it('일반 사용자는 비밀번호 없이 원댓글도 답댓글도 쓸 수 없다', async () => {
    await insertEntry({ id: 'parent-1' });

    await expect(
      createGuestbookEntry({ authorName: 'guest', content: 'hi', isSecret: false }),
    ).rejects.toThrow('password is required');
    await expect(
      createGuestbookEntry({
        authorName: 'guest',
        content: 'hi',
        isSecret: false,
        parentId: 'parent-1',
      }),
    ).rejects.toThrow('password is required');
  });

  it('일반 사용자의 비밀 원댓글은 생성 직후에도 본문을 숨겨 반환한다', async () => {
    const created = await createGuestbookEntry({
      authorName: 'guest',
      content: 'secret',
      isSecret: true,
      password: '1234',
    });

    expect(created).toMatchObject({ content: '', is_content_masked: true, is_secret: true });
    expect((await readEntry(created.id))?.content).toBe('secret');
  });

  it('관리자 원댓글은 비밀번호 없이 쓸 수 있다', async () => {
    const created = await createGuestbookEntry({
      authorName: 'admin',
      content: 'notice',
      isAdminAuthor: true,
      isSecret: false,
    });

    expect(created).toMatchObject({ content: 'notice', is_admin_author: true });
  });
});

describe('방명록 수정·삭제·비밀글 열람', () => {
  it('Supabase 시절 해시를 확인하고, 성공하면 물려받은 답글까지 지금 방식으로 바꾼다', async () => {
    const salt = '00112233445566778899aabbccddeeff';
    const derivedKey = scryptSync('legacy-pass', salt, 64, {
      N: 2 ** 14,
      maxmem: 64 * 1024 * 1024,
      p: 1,
      r: 8,
    }).toString('hex');
    const legacyHash = `${salt}:${derivedKey}`;
    await insertEntry({ id: 'legacy', isSecret: true, passwordHash: legacyHash });
    await insertEntry({
      id: 'admin-reply',
      isAdminAuthor: true,
      isSecret: true,
      parentId: 'legacy',
      passwordHash: legacyHash,
    });

    await expect(
      verifyGuestbookSecret({ entryId: 'legacy', password: 'wrong' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.invalidPassword });
    expect((await readEntry('legacy'))?.passwordHash).toBe(legacyHash);

    await expect(
      verifyGuestbookSecret({ entryId: 'legacy', password: 'legacy-pass' }),
    ).resolves.toMatchObject({ content: 'content-legacy', is_content_masked: false });

    const upgraded = (await readEntry('legacy'))?.passwordHash;
    expect(upgraded).toMatch(/^v2:test:/);
    expect((await readEntry('admin-reply'))?.passwordHash).toBe(upgraded);
    await expect(
      verifyGuestbookSecret({ entryId: 'admin-reply', password: 'legacy-pass' }),
    ).resolves.toMatchObject({ content: 'content-admin-reply' });
  });

  it('다른 비밀 키로 만든 해시는 맞는 비밀번호여도 통과시키지 않는다', async () => {
    const otherKeyHash = hashGuestbookPassword('1234').replace(/^v2:test:/, 'v2:old:');
    await insertEntry({ id: 'other-key', isSecret: true, passwordHash: otherKeyHash });

    await expect(
      verifyGuestbookSecret({ entryId: 'other-key', password: '1234' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.invalidPassword });
  });

  it('비밀번호가 맞으면 본문과 수정 시각을 바꾼 결과를 돌려준다', async () => {
    await insertEntry({ id: 'entry-1' });

    const updated = await updateGuestbookEntry({
      content: ' edited ',
      entryId: 'entry-1',
      password: '1234',
    });

    expect(updated.content).toBe('edited');
    expect(updated.updated_at > OLD_TIME).toBe(true);
    expect((await readEntry('entry-1'))?.content).toBe('edited');
  });

  it('비밀번호가 틀리면 수정하지 않는다', async () => {
    await insertEntry({ id: 'entry-1' });

    await expect(
      updateGuestbookEntry({ content: 'edited', entryId: 'entry-1', password: 'wrong' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.invalidPassword });
    expect((await readEntry('entry-1'))?.content).toBe('content-entry-1');
  });

  it('관리자가 쓴 글은 관리자만 고치고 지울 수 있다', async () => {
    await insertEntry({ id: 'admin-entry', isAdminAuthor: true, passwordHash: null });

    await expect(
      updateGuestbookEntry({ content: 'edited', entryId: 'admin-entry', password: '' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.adminAuthRequired });
    await expect(
      deleteGuestbookEntry({ entryId: 'admin-entry', password: '' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.adminAuthRequired });

    await expect(
      updateGuestbookEntry({
        content: 'edited',
        entryId: 'admin-entry',
        isAdminActor: true,
        password: '',
      }),
    ).resolves.toMatchObject({ content: 'edited' });
  });

  it('삭제는 지운 시각만 남기고, 지운 글은 다시 찾지 못한다', async () => {
    await insertEntry({ id: 'parent-1' });
    await insertEntry({ id: 'reply-1', parentId: 'parent-1' });

    await expect(deleteGuestbookEntry({ entryId: 'reply-1', password: '1234' })).resolves.toEqual({
      id: 'reply-1',
      parentId: 'parent-1',
    });
    expect((await readEntry('reply-1'))?.deletedAt).not.toBeNull();

    await expect(
      deleteGuestbookEntry({ entryId: 'reply-1', password: '1234' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.entryNotFound });
    await expect(
      updateGuestbookEntry({ content: 'edited', entryId: 'reply-1', password: '1234' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.entryNotFound });
  });

  it('비밀글은 비밀번호가 틀리면 본문을 돌려주지 않는다', async () => {
    await insertEntry({ id: 'secret-1', isSecret: true });

    await expect(
      verifyGuestbookSecret({ entryId: 'secret-1', password: 'wrong' }),
    ).rejects.toMatchObject({ code: GUESTBOOK_ERROR_CODE.invalidPassword });
  });
});
