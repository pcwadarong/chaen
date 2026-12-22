// @vitest-environment node
import { unstable_cacheTag } from 'next/cache';
import { vi } from 'vitest';

import { getGuestbookThreads } from '@/entities/guestbook/api/get-guestbook-threads';
import { guestbookEntries } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

/** 2026-03-05 00:MM 형태의 ISO 시각을 만듭니다. */
const at = (minute: number) => `2026-03-05T00:${String(minute).padStart(2, '0')}:00.000Z`;

type EntrySeed = {
  content?: string;
  createdAt: string;
  deletedAt?: string | null;
  id: string;
  isAdminAuthor?: boolean;
  isSecret?: boolean;
  parentId?: string | null;
};

/** 부모를 먼저 넣어야 parent_id 참조가 걸리므로, 호출하는 쪽에서 원댓글 → 답글 순서로 넘깁니다. */
const insertEntries = async (seeds: EntrySeed[]) => {
  await testDatabase.database.insert(guestbookEntries).values(
    seeds.map(
      ({
        content,
        createdAt,
        deletedAt = null,
        id,
        isAdminAuthor = false,
        isSecret = false,
        parentId = null,
      }) => ({
        authorName: `author-${id}`,
        content: content ?? `content-${id}`,
        createdAt,
        deletedAt,
        id,
        isAdminAuthor,
        isSecret,
        parentId,
        passwordHash: 'hashed-password',
        updatedAt: createdAt,
      }),
    ),
  );
};

describe('getGuestbookThreads', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
    vi.clearAllMocks();
  });

  it('글이 없으면 빈 목록과 null cursor를 돌려준다', async () => {
    await expect(getGuestbookThreads({})).resolves.toEqual({ items: [], nextCursor: null });
  });

  it('원댓글을 최신순으로, 답글은 오래된 순으로 묶어 돌려주고 캐시 태그를 단다', async () => {
    await insertEntries([
      { createdAt: at(0), id: 'parent-old' },
      { createdAt: at(10), id: 'parent-new' },
    ]);
    await insertEntries([
      { createdAt: at(5), id: 'reply-late', isAdminAuthor: true, parentId: 'parent-old' },
      { createdAt: at(1), id: 'reply-early', parentId: 'parent-old' },
    ]);

    const result = await getGuestbookThreads({ limit: 12 });

    expect(result.items.map(item => item.id)).toEqual(['parent-new', 'parent-old']);
    expect(result.items[1]?.replies.map(reply => reply.id)).toEqual(['reply-early', 'reply-late']);
    expect(result.items[1]?.replies[1]?.is_admin_author).toBe(true);
    expect(result.nextCursor).toBeNull();
    expect(vi.mocked(unstable_cacheTag).mock.calls.flat()).toEqual(
      expect.arrayContaining([
        'guestbook',
        'guestbook:parent-old',
        'guestbook:replies:parent-old',
        'guestbook:reply-early',
      ]),
    );
  });

  it('돌려주는 원댓글과 답글에 password_hash가 없다', async () => {
    await insertEntries([{ createdAt: at(0), id: 'parent-1' }]);
    await insertEntries([{ createdAt: at(1), id: 'reply-1', parentId: 'parent-1' }]);

    const publicPage = await getGuestbookThreads({});
    const adminPage = await getGuestbookThreads({ includeSecret: true });

    [publicPage, adminPage].forEach(page => {
      expect(page.items[0]).not.toHaveProperty('password_hash');
      expect(page.items[0]?.replies[0]).not.toHaveProperty('password_hash');
    });
  });

  it('includeSecret이 없으면 비밀글 내용을 비우고 가림 표시를 단다', async () => {
    await insertEntries([
      { content: '비밀 원댓글', createdAt: at(0), id: 'parent-secret', isSecret: true },
      { content: '공개 원댓글', createdAt: at(1), id: 'parent-public' },
    ]);
    await insertEntries([
      {
        content: '비밀 답글',
        createdAt: at(2),
        id: 'reply-secret',
        isSecret: true,
        parentId: 'parent-public',
      },
    ]);

    const result = await getGuestbookThreads({});
    const secretParent = result.items.find(item => item.id === 'parent-secret');
    const publicParent = result.items.find(item => item.id === 'parent-public');

    expect(secretParent).toMatchObject({ content: '', is_content_masked: true, is_secret: true });
    expect(publicParent).toMatchObject({ content: '공개 원댓글', is_content_masked: false });
    expect(publicParent?.replies[0]).toMatchObject({ content: '', is_content_masked: true });
  });

  it('includeSecret이 true면 비밀글 내용을 그대로 보여주고 캐시 태그를 달지 않는다', async () => {
    await insertEntries([
      { content: '비밀 원댓글', createdAt: at(0), id: 'parent-secret', isSecret: true },
    ]);
    await insertEntries([
      {
        content: '비밀 답글',
        createdAt: at(1),
        id: 'reply-secret',
        isSecret: true,
        parentId: 'parent-secret',
      },
    ]);

    const result = await getGuestbookThreads({ includeSecret: true });

    expect(result.items[0]).toMatchObject({ content: '비밀 원댓글', is_content_masked: false });
    expect(result.items[0]?.replies[0]).toMatchObject({
      content: '비밀 답글',
      is_content_masked: false,
    });
    expect(unstable_cacheTag).not.toHaveBeenCalled();
  });

  it('삭제된 원댓글은 남은 답글이 없으면 빼고, 있으면 유지한다', async () => {
    await insertEntries([
      { createdAt: at(0), deletedAt: at(20), id: 'parent-deleted-alone' },
      { createdAt: at(1), deletedAt: at(20), id: 'parent-deleted-with-reply' },
    ]);
    await insertEntries([
      { createdAt: at(2), id: 'reply-alive', parentId: 'parent-deleted-with-reply' },
      { createdAt: at(3), deletedAt: at(4), id: 'reply-deleted', parentId: 'parent-deleted-alone' },
    ]);

    const result = await getGuestbookThreads({});

    expect(result.items.map(item => item.id)).toEqual(['parent-deleted-with-reply']);
    expect(result.items[0]?.replies.map(reply => reply.id)).toEqual(['reply-alive']);
  });

  it('삭제된 답글은 목록에서 뺀다', async () => {
    await insertEntries([{ createdAt: at(0), id: 'parent-1' }]);
    await insertEntries([
      { createdAt: at(1), id: 'reply-alive', parentId: 'parent-1' },
      { createdAt: at(2), deletedAt: at(3), id: 'reply-deleted', parentId: 'parent-1' },
    ]);

    const result = await getGuestbookThreads({});

    expect(result.items[0]?.replies.map(reply => reply.id)).toEqual(['reply-alive']);
  });

  it('offset cursor로 원댓글을 limit개씩 넘기고, 덜 찬 페이지에서 cursor를 null로 둔다', async () => {
    await insertEntries(
      Array.from({ length: 5 }, (_, index) => ({ createdAt: at(index), id: `parent-${index}` })),
    );

    const first = await getGuestbookThreads({ limit: 2 });
    const second = await getGuestbookThreads({ cursor: first.nextCursor, limit: 2 });
    const third = await getGuestbookThreads({ cursor: second.nextCursor, limit: 2 });

    expect(first.items.map(item => item.id)).toEqual(['parent-4', 'parent-3']);
    expect(first.nextCursor).toBe('2');
    expect(second.items.map(item => item.id)).toEqual(['parent-2', 'parent-1']);
    expect(second.nextCursor).toBe('4');
    expect(third.items.map(item => item.id)).toEqual(['parent-0']);
    expect(third.nextCursor).toBeNull();
  });

  it('숨긴 삭제 원댓글도 offset에 세어 다음 cursor가 밀리지 않는다', async () => {
    await insertEntries([
      { createdAt: at(0), id: 'parent-0' },
      { createdAt: at(1), deletedAt: at(9), id: 'parent-deleted' },
      { createdAt: at(2), id: 'parent-2' },
    ]);

    const first = await getGuestbookThreads({ limit: 2 });
    const second = await getGuestbookThreads({ cursor: first.nextCursor, limit: 2 });

    expect(first.items.map(item => item.id)).toEqual(['parent-2']);
    expect(first.nextCursor).toBe('2');
    expect(second.items.map(item => item.id)).toEqual(['parent-0']);
    expect(second.nextCursor).toBeNull();
  });
});
