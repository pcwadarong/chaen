import { and, asc, desc, inArray, isNull } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import {
  createGuestbookEntryCacheTag,
  createGuestbookRepliesCacheTag,
  GUESTBOOK_CACHE_TAG,
} from '@/entities/guestbook/model/cache-tags';
import type {
  GuestbookEntry,
  GuestbookEntryRow,
  GuestbookThreadItem,
  GuestbookThreadPage,
} from '@/entities/guestbook/model/types';
import { getDb } from '@/shared/lib/db/client';
import { guestbookEntries } from '@/shared/lib/db/schema';
import { parseOffsetCursor, parseOffsetLimit } from '@/shared/lib/pagination/offset-pagination';

import 'server-only';

/** 비밀번호 해시를 뺀 방명록 행입니다. 해시는 처음부터 읽지 않습니다. */
type GuestbookEntryPublicRow = Omit<GuestbookEntryRow, 'password_hash'>;

const publicEntryColumns = {
  author_blog_url: guestbookEntries.authorBlogUrl,
  author_name: guestbookEntries.authorName,
  content: guestbookEntries.content,
  created_at: guestbookEntries.createdAt,
  deleted_at: guestbookEntries.deletedAt,
  id: guestbookEntries.id,
  is_admin_author: guestbookEntries.isAdminAuthor,
  is_secret: guestbookEntries.isSecret,
  parent_id: guestbookEntries.parentId,
  updated_at: guestbookEntries.updatedAt,
} satisfies Record<keyof GuestbookEntryPublicRow, unknown>;

const toDerivedAdminFlags = (entry: GuestbookEntryPublicRow) => ({
  is_admin_author: Boolean(entry.is_admin_author),
});

type GetGuestbookThreadsOptions = {
  cursor?: string | null;
  includeSecret?: boolean;
  limit?: number;
};

/**
 * 원댓글 목록을 조회합니다.
 */
const fetchGuestbookParents = async (
  offset: number,
  limit: number,
): Promise<GuestbookEntryPublicRow[]> =>
  getDb()
    .select(publicEntryColumns)
    .from(guestbookEntries)
    .where(isNull(guestbookEntries.parentId))
    .orderBy(desc(guestbookEntries.createdAt))
    .limit(limit)
    .offset(offset);

/**
 * 전달된 원댓글 id 목록에 대한 대댓글을 한 번에 조회해 parent별로 그룹핑합니다.
 *
 * parent별 개별 조회(N+1) 대신 한 번의 쿼리로 읽고, 모든 parentId를 빈 배열로 초기화한 뒤
 * `created_at` 오름차순 정렬 결과를 순서대로 담아 parent 내부 순서를 보존합니다.
 */
const fetchRepliesByParentIds = async (
  parentIds: string[],
): Promise<Record<string, GuestbookEntryPublicRow[]>> => {
  if (parentIds.length === 0) return {};

  const repliesByParent: Record<string, GuestbookEntryPublicRow[]> = Object.fromEntries(
    parentIds.map(parentId => [parentId, []]),
  );

  const replies = await getDb()
    .select(publicEntryColumns)
    .from(guestbookEntries)
    .where(and(inArray(guestbookEntries.parentId, parentIds), isNull(guestbookEntries.deletedAt)))
    .orderBy(asc(guestbookEntries.createdAt));

  replies.forEach(reply => {
    if (reply.parent_id && repliesByParent[reply.parent_id]) {
      repliesByParent[reply.parent_id].push(reply);
    }
  });

  return repliesByParent;
};

/**
 * 비밀글 노출 정책에 맞춰 공개 가능한 형태로 항목을 변환합니다.
 */
const toPublicGuestbookEntry = (
  entry: GuestbookEntryPublicRow,
  includeSecret: boolean,
): GuestbookEntry => {
  if (!entry.is_secret || includeSecret) {
    return {
      ...entry,
      ...toDerivedAdminFlags(entry),
      is_content_masked: false,
    };
  }

  return {
    ...entry,
    content: '',
    ...toDerivedAdminFlags(entry),
    is_content_masked: true,
  };
};

/**
 * 공개용 방명록 스레드 페이지를 `use cache`로 캐시합니다.
 */
const readCachedGuestbookThreads = async (
  offset: number,
  normalizedLimit: number,
): Promise<GuestbookThreadPage> => {
  'use cache';

  const parents = await fetchGuestbookParents(offset, normalizedLimit);
  const parentIds = parents.map(parent => parent.id);
  const repliesByParentId = await fetchRepliesByParentIds(parentIds);

  const items: GuestbookThreadItem[] = parents.flatMap(parent => {
    const replies = (repliesByParentId[parent.id] ?? []).map(reply =>
      toPublicGuestbookEntry(reply, false),
    );
    const shouldHideDeletedParent = Boolean(parent.deleted_at) && replies.length === 0;
    if (shouldHideDeletedParent) return [];

    return [
      {
        ...toPublicGuestbookEntry(parent, false),
        replies,
      },
    ];
  });
  const page = {
    items,
    nextCursor: parents.length === normalizedLimit ? String(offset + parents.length) : null,
  };
  const guestbookTags = items.flatMap(thread => [
    createGuestbookEntryCacheTag(thread.id),
    createGuestbookRepliesCacheTag(thread.id),
    ...thread.replies.map(reply => createGuestbookEntryCacheTag(reply.id)),
  ]);

  cacheTag(GUESTBOOK_CACHE_TAG, ...guestbookTags);
  // UGC라 태그 무효화가 늦어도 짧은 TTL로 신선도를 유지함.
  cacheLife({ expire: 3600, revalidate: 300, stale: 60 });

  return page;
};

/**
 * 방명록 원댓글+대댓글 페이지 데이터를 cursor(offset) 기반으로 조회합니다.
 * `nextCursor`를 다음 요청의 `cursor`로 전달하면 무한스크롤을 이어갈 수 있습니다.
 */
export const getGuestbookThreads = async ({
  cursor,
  includeSecret = false,
  limit,
}: GetGuestbookThreadsOptions): Promise<GuestbookThreadPage> => {
  const normalizedLimit = parseOffsetLimit(limit);
  const offset = parseOffsetCursor(cursor);
  const readThreads = async (shouldIncludeSecret: boolean) => {
    const parents = await fetchGuestbookParents(offset, normalizedLimit);
    const parentIds = parents.map(parent => parent.id);
    const repliesByParentId = await fetchRepliesByParentIds(parentIds);

    const items: GuestbookThreadItem[] = parents.flatMap(parent => {
      const replies = (repliesByParentId[parent.id] ?? []).map(reply =>
        toPublicGuestbookEntry(reply, shouldIncludeSecret),
      );
      const shouldHideDeletedParent = Boolean(parent.deleted_at) && replies.length === 0;
      if (shouldHideDeletedParent) return [];

      return [
        {
          ...toPublicGuestbookEntry(parent, shouldIncludeSecret),
          replies,
        },
      ];
    });

    return {
      items,
      nextCursor: parents.length === normalizedLimit ? String(offset + parents.length) : null,
    };
  };

  if (includeSecret) {
    return readThreads(true);
  }

  return readCachedGuestbookThreads(offset, normalizedLimit);
};
