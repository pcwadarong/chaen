import type { AdminArticleListItem } from '@/entities/article/model/types';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

export type AdminArticleStat = Pick<
  AdminArticleListItem,
  'publish_at' | 'view_count' | 'visibility'
>;

/** Supabase가 한 번에 돌려주는 행 수의 기본 상한입니다. */
const PAGE_SIZE = 1000;

/**
 * 모든 아티클의 조회수와 공개 여부, 게시 시점을 읽습니다.
 * 목록 조회에는 개수 제한이 있어 합계를 내면 오래된 글이 빠지므로, 끝까지 나눠 읽습니다.
 */
export const getAdminArticleStats = async (): Promise<AdminArticleStat[]> => {
  // 설정이 없을 때 빈 목록을 돌려주면 합계가 0으로 보이므로, 예외로 알리는 클라이언트를 씁니다.
  const supabase = createServiceRoleSupabaseClient();

  const stats: AdminArticleStat[] = [];

  while (true) {
    const { data, error } = await supabase
      .from('articles')
      .select('publish_at,view_count,visibility')
      // 나눠 읽는 사이 순서가 바뀌면 빠지거나 겹치므로, 바뀌지 않는 값으로 정렬합니다.
      .order('id')
      .range(stats.length, stats.length + PAGE_SIZE - 1);

    if (error) throw new Error(`[admin-articles] 지표 조회 실패: ${error.message}`);

    const page = (data ?? []) as AdminArticleStat[];
    // 서버의 상한이 더 작아도 빠뜨리지 않도록, 빈 쪽이 나올 때까지 읽습니다.
    if (page.length === 0) return stats;

    stats.push(...page);
  }
};
