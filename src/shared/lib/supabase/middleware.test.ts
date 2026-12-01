// @vitest-environment node

import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

import { getSupabaseEnvOptional } from '@/shared/lib/supabase/config';
import { updateSession } from '@/shared/lib/supabase/middleware';

vi.mock('@supabase/ssr', () => ({ createServerClient: vi.fn() }));

vi.mock('@/shared/lib/supabase/config', () => ({ getSupabaseEnvOptional: vi.fn() }));

const SUPABASE_ENV = { supabaseAnonKey: 'anon-key', supabaseUrl: 'https://example.supabase.co' };

describe('updateSession', () => {
  const request = new NextRequest('https://chaen.test/ko');

  it('Supabase 환경변수가 없으면, 클라이언트를 만들지 않고 받은 응답을 그대로 돌려줘야 한다', async () => {
    vi.mocked(getSupabaseEnvOptional).mockReturnValue(null);
    const response = NextResponse.next();

    expect(await updateSession(request, response)).toBe(response);
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it('사용자 조회 중 토큰이 갱신되면, 새 쿠키를 받은 응답에 실어야 한다', async () => {
    vi.mocked(getSupabaseEnvOptional).mockReturnValue(SUPABASE_ENV);
    vi.mocked(createServerClient).mockImplementation(((
      _url: string,
      _key: string,
      { cookies }: { cookies: { setAll: (values: unknown[]) => void } },
    ) => ({
      auth: {
        getUser: async () =>
          cookies.setAll([{ name: 'sb-auth-token', options: { path: '/' }, value: 'new' }]),
      },
    })) as never);
    const response = NextResponse.redirect('https://chaen.test/ko/gallery');

    const result = await updateSession(request, response);

    expect(result).toBe(response);
    expect(result.cookies.get('sb-auth-token')?.value).toBe('new');
    expect(result.headers.get('location')).toBe('https://chaen.test/ko/gallery');
  });
});
