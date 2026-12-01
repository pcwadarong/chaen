import type { AdminProjectListItem } from '@/entities/project/model/types';
import { createOptionalServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

type AdminProjectTranslationRow = { locale: string; title: string };

type AdminProjectRow = Omit<AdminProjectListItem, 'title'> & {
  project_translations: AdminProjectTranslationRow[];
};

type AdminProjectSupabaseClient = NonNullable<
  ReturnType<typeof createOptionalServiceRoleSupabaseClient>
>;

/**
 * 관리자 프로젝트 제목은 한국어를 우선으로 사용하고, 없으면 조회된 첫 번역을 사용합니다.
 */
const pickAdminProjectTranslation = (rows: AdminProjectTranslationRow[]) =>
  rows.find(row => row.locale === 'ko') ?? rows[0] ?? null;

/**
 * 관리자 프로젝트 목록용 base row를 현재 공개 정렬 규칙과 동일한 우선순위로 조회합니다.
 */
const fetchAdminProjectRows = async ({
  limit,
  supabase,
}: {
  limit: number;
  supabase: AdminProjectSupabaseClient;
}): Promise<AdminProjectRow[]> => {
  const { data, error } = await supabase
    .from('projects')
    .select(
      // 제목만 함께 받습니다. 본문도 같은 테이블에 있어 필요한 열을 적습니다.
      'id,slug,visibility,publish_at,display_order,thumbnail_url,created_at,updated_at,project_translations(locale,title)',
    )
    .order('display_order', {
      ascending: true,
      nullsFirst: false,
    })
    .order('publish_at', {
      ascending: false,
      nullsFirst: false,
    })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`[admin-projects] base row 조회 실패: ${error.message}`);
  }

  return (data ?? []) as AdminProjectRow[];
};

/**
 * 함께 받은 번역에서 제목을 골라 목록 항목으로 만듭니다.
 */
const toAdminProjectItem = ({
  project_translations: translations,
  ...row
}: AdminProjectRow): AdminProjectListItem => {
  const translation = pickAdminProjectTranslation(translations);

  if (!translation) {
    throw new Error(`[admin-projects] 조회 가능한 번역이 없습니다. projectId=${row.id}`);
  }

  return { ...row, title: translation.title };
};

/**
 * 관리자 콘텐츠 화면에 사용할 프로젝트 목록을 조회합니다.
 */
export const getAdminProjects = async ({
  limit = 50,
}: {
  limit?: number;
} = {}): Promise<AdminProjectListItem[]> => {
  const supabase = createOptionalServiceRoleSupabaseClient();
  if (!supabase) return [];

  const rows = await fetchAdminProjectRows({
    limit,
    supabase,
  });

  return rows.map(toAdminProjectItem);
};
