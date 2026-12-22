import { eq, sql } from 'drizzle-orm';

import { getDb } from '@/shared/lib/db/client';
import { publicCacheVersion } from '@/shared/lib/db/schema';

import 'server-only';

const ROW_ID = 1;

/**
 * 공개 화면 HTML 캐시의 지금 세대 번호를 읽습니다. Worker가 캐시 이름에 넣습니다.
 *
 * @returns 세대 번호. 행이 없으면 오류를 던져, 호출한 쪽이 캐시를 건너뛰게 합니다.
 */
export const readPublicCacheVersion = async (): Promise<number> => {
  const row = await getDb()
    .select({ version: publicCacheVersion.version })
    .from(publicCacheVersion)
    .where(eq(publicCacheVersion.id, ROW_ID))
    .get();
  if (!row) throw new Error('public_cache_version 행이 없습니다.');

  return row.version;
};

/**
 * 세대 번호를 1 올려, 모든 데이터센터의 공개 HTML 캐시를 한 번에 쓸모없게 만듭니다.
 * 덧셈을 SQL 안에서 해서, 두 쓰기가 동시에 올려도 번호가 겹치지 않습니다.
 */
export const bumpPublicCacheVersion = async (): Promise<void> => {
  await getDb()
    .update(publicCacheVersion)
    .set({ version: sql`${publicCacheVersion.version} + 1` })
    .where(eq(publicCacheVersion.id, ROW_ID));
};
