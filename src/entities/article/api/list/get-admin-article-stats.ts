import type { AdminArticleListItem } from '@/entities/article/model/types';
import { getDb } from '@/shared/lib/db/client';
import { articles } from '@/shared/lib/db/schema';

import 'server-only';

export type AdminArticleStat = Pick<
  AdminArticleListItem,
  'publish_at' | 'view_count' | 'visibility'
>;

/**
 * 모든 아티클의 조회수와 공개 여부, 게시 시점을 읽습니다.
 * D1은 Supabase처럼 한 번에 돌려주는 행 수에 상한이 없어, 나눠 읽지 않고 한 번에 받습니다.
 *
 * @returns 아티클마다 지표 계산에 필요한 세 값입니다.
 */
export const getAdminArticleStats = async (): Promise<AdminArticleStat[]> =>
  getDb()
    .select({
      publish_at: articles.publishAt,
      view_count: articles.viewCount,
      visibility: articles.visibility,
    })
    .from(articles);
