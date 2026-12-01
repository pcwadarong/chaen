import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';

import { getSupabaseEnvOptional } from '@/shared/lib/supabase/config';

/**
 * 미들웨어에서 세션을 갱신하고 응답 쿠키를 동기화합니다.
 * Supabase 환경변수 없이 도는 CI에서도 페이지는 열려야 하므로, 없으면 갱신만 건너뜁니다.
 */
export const updateSession = async (request: NextRequest, response?: NextResponse) => {
  const nextResponse =
    response ??
    NextResponse.next({
      request,
    });

  const env = getSupabaseEnvOptional();
  if (!env) return nextResponse;

  const { supabaseAnonKey, supabaseUrl } = env;

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        cookiesToSet.forEach(({ name, options, value }) => {
          nextResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  await supabase.auth.getUser();

  return nextResponse;
};
