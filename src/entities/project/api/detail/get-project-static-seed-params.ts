import { createOptionalPublicServerSupabaseClient } from '@/shared/lib/supabase/public-server';

type ProjectStaticSeedParam = {
  id: string;
};

/**
 * 배포할 때 미리 만들 프로젝트 상세의 slug를 모두 반환합니다.
 * 빠진 프로젝트는 첫 방문자가 페이지를 만드는 동안 로딩 표시 없이 기다립니다.
 */
export const getProjectStaticSeedParams = async (): Promise<ProjectStaticSeedParam[]> => {
  const supabase = createOptionalPublicServerSupabaseClient();
  if (!supabase) return [];
  const nowIsoString = new Date().toISOString();

  const { data, error } = await supabase
    .from('projects')
    .select('slug')
    .eq('visibility', 'public')
    .not('slug', 'is', null)
    .not('publish_at', 'is', null)
    .lte('publish_at', nowIsoString)
    .order('publish_at', { ascending: false });

  if (error) return [];

  return (data ?? [])
    .map(item => item.slug?.trim() ?? '')
    .filter(Boolean)
    .map(id => ({ id }));
};
