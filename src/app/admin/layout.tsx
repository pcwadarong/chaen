import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { type ReactNode, Suspense } from 'react';

import { ADMIN_LOCALE } from '@/features/admin-session/model/admin-path';
import { JAPANESE_FONT_STYLESHEET_HREF } from '@/shared/config/font-assets';
import { preloadFonts } from '@/shared/lib/font/preload-fonts';
import { getSupabaseAdminEnvOptional } from '@/shared/lib/supabase/config';
import { AuthProvider, ThemeProvider } from '@/shared/providers';
import { RouteAwareAppFrame } from '@/widgets/app-frame/ui/route-aware-app-frame';
import { GlobalNav } from '@/widgets/global-nav/ui/global-nav';

type AdminLayoutProps = Readonly<{
  children: ReactNode;
}>;

const navFallbackStyle = {
  minHeight: '5.5625rem',
  width: '100%',
} as const;

/**
 * 관리자 전용 non-localized 레이아웃입니다.
 * 관리자 UI 텍스트만 한국어 메시지 번들로 고정 공급합니다.
 */
const AdminLayout = async ({ children }: AdminLayoutProps) => {
  const messages = await getMessages({ locale: ADMIN_LOCALE });
  preloadFonts(ADMIN_LOCALE);

  const { adminUserId } = getSupabaseAdminEnvOptional();

  return (
    <NextIntlClientProvider locale={ADMIN_LOCALE} messages={messages}>
      <ThemeProvider>
        <AuthProvider adminUserId={adminUserId}>
          {/* 에디터에서 일본어 번역문을 입력하고 미리 본다. */}
          <link href={JAPANESE_FONT_STYLESHEET_HREF} precedence="default" rel="stylesheet" />
          <div lang={ADMIN_LOCALE}>
            <RouteAwareAppFrame
              nav={
                <Suspense fallback={<div aria-hidden style={navFallbackStyle} />}>
                  <GlobalNav />
                </Suspense>
              }
            >
              {children}
            </RouteAwareAppFrame>
          </div>
        </AuthProvider>
      </ThemeProvider>
    </NextIntlClientProvider>
  );
};

export default AdminLayout;
