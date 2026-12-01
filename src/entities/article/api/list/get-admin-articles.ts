import type { AdminArticleListItem } from '@/entities/article/model/types';
import { createOptionalServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

type AdminArticleTranslationRow = { locale: string; title: string };

type AdminArticleRow = Omit<AdminArticleListItem, 'title'> & {
  article_translations: AdminArticleTranslationRow[];
};

type AdminArticleSupabaseClient = NonNullable<
  ReturnType<typeof createOptionalServiceRoleSupabaseClient>
>;

/**
 * 관리자 아티클 목록/지표용 base row를 정렬 기준에 맞춰 조회합니다.
 */
const fetchAdminArticleRows = async ({
  limit,
  sortBy,
  supabase,
}: {
  limit: number;
  sortBy: 'publish_at' | 'view_count';
  supabase: AdminArticleSupabaseClient;
}): Promise<AdminArticleRow[]> => {
  const query = supabase
    .from('articles')
    .select(
      // 제목만 함께 받습니다. 본문도 같은 테이블에 있어 필요한 열을 적습니다.
      'id,slug,visibility,publish_at,thumbnail_url,created_at,updated_at,view_count,article_translations(locale,title)',
    )
    .order(sortBy, {
      ascending: false,
      nullsFirst: false,
    });

  if (sortBy === 'publish_at') {
    query.order('created_at', { ascending: false });
  } else {
    query.order('publish_at', {
      ascending: false,
      nullsFirst: false,
    });
  }

  const { data, error } = await query.limit(limit);

  if (error) {
    throw new Error(`[admin-articles] base row 조회 실패: ${error.message}`);
  }

  return (data ?? []) as AdminArticleRow[];
};

/**
 * 관리자 제목은 한국어를 우선으로 사용하고, 없으면 조회된 첫 번역을 사용합니다.
 */
const pickAdminArticleTranslation = (rows: AdminArticleTranslationRow[]) =>
  rows.find(row => row.locale === 'ko') ?? rows[0] ?? null;

/**
 * 함께 받은 번역에서 제목을 골라 목록 항목으로 만듭니다.
 */
const toAdminArticleItem = ({
  article_translations: translations,
  ...row
}: AdminArticleRow): AdminArticleListItem => {
  const translation = pickAdminArticleTranslation(translations);

  if (!translation) {
    throw new Error(`[admin-articles] 조회 가능한 번역이 없습니다. articleId=${row.id}`);
  }

  return { ...row, title: translation.title };
};

/**
 * 관리자 콘텐츠 화면에 사용할 아티클 목록을 최근 발행 순으로 조회합니다.
 */
export const getAdminArticles = async ({
  limit = 50,
}: {
  limit?: number;
} = {}): Promise<AdminArticleListItem[]> => {
  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) return [];

  const rows = await fetchAdminArticleRows({
    limit,
    sortBy: 'publish_at',
    supabase,
  });

  return rows.map(toAdminArticleItem);
};

/**
 * 관리자 분석 화면에 사용할 인기 아티클 Top N을 조회합니다.
 */
export const getAdminTopArticles = async ({
  limit = 5,
}: {
  limit?: number;
} = {}): Promise<AdminArticleListItem[]> => {
  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) return [];

  const rows = await fetchAdminArticleRows({
    limit,
    sortBy: 'view_count',
    supabase,
  });

  return rows.map(toAdminArticleItem);
};
