import { Outlet } from 'react-router';
import { IntlProvider } from 'use-intl';

import { ADMIN_LOCALE } from '@/features/admin-session/model/admin-path';
import { JAPANESE_FONT_STYLESHEET_HREF } from '@/shared/config/font-assets';
import { AuthProvider } from '@/shared/providers/auth-provider';
import { ThemeProvider } from '@/shared/providers/theme-provider';
import { RouteAwareAppFrame } from '@/widgets/app-frame/ui/route-aware-app-frame';
import { GlobalNav } from '@/widgets/global-nav/ui/global-nav';

import { messagesByLocale } from '../messages';

/** 관리자 화면은 검색에 나오지 않게 하고, 저장해 둔 HTML도 쓰지 않습니다. */
export const meta = () => [{ content: 'noindex, nofollow', name: 'robots' }];
export const headers = () => ({ 'Cache-Control': 'private, no-store' });

/** 관리자 화면의 틀입니다. 문구는 한국어로 고정합니다(src/app/admin/layout.tsx와 같습니다). */
const AdminLayout = () => (
  <IntlProvider
    locale={ADMIN_LOCALE}
    messages={messagesByLocale[ADMIN_LOCALE] as never}
    timeZone="Asia/Seoul"
  >
    <ThemeProvider>
      <AuthProvider>
        {/* 에디터에서 일본어 번역문을 입력하고 미리 봅니다. */}
        <link href={JAPANESE_FONT_STYLESHEET_HREF} precedence="default" rel="stylesheet" />
        <div lang={ADMIN_LOCALE}>
          <RouteAwareAppFrame nav={<GlobalNav />}>
            <Outlet />
          </RouteAwareAppFrame>
        </div>
      </AuthProvider>
    </ThemeProvider>
  </IntlProvider>
);

export default AdminLayout;
