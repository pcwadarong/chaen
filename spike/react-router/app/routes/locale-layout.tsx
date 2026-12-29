import { data, Outlet } from 'react-router';
import { IntlProvider } from 'use-intl';

import { messagesByLocale } from '@/i18n/messages';
import { isValidLocale } from '@/i18n/routing';
import { getFontPreloadHrefs, JAPANESE_FONT_STYLESHEET_HREF } from '@/shared/config/font-assets';
import { AuthProvider } from '@/shared/providers/auth-provider';
import { ThemeProvider } from '@/shared/providers/theme-provider';
import { RouteAwareAppFrame } from '@/widgets/app-frame/ui/route-aware-app-frame';
import { GlobalNav } from '@/widgets/global-nav/ui/global-nav';

import type { Route } from './+types/locale-layout';

export const loader = ({ params }: Route.LoaderArgs) => {
  if (!isValidLocale(params.locale)) throw data(null, { status: 404 });

  return { locale: params.locale, messages: messagesByLocale[params.locale] };
};

/** 문구는 언어가 바뀔 때만 다시 받습니다. */
export const shouldRevalidate = ({
  currentParams,
  nextParams,
}: {
  currentParams: { locale?: string };
  nextParams: { locale?: string };
}) => currentParams.locale !== nextParams.locale;

const LocaleLayout = ({ loaderData: { locale, messages } }: Route.ComponentProps) => (
  <IntlProvider locale={locale} messages={messages as never} timeZone="Asia/Seoul">
    {getFontPreloadHrefs(locale).map(href => (
      <link
        as="font"
        crossOrigin="anonymous"
        href={href}
        key={href}
        rel="preload"
        type="font/woff2"
      />
    ))}
    <ThemeProvider>
      <AuthProvider>
        {locale === 'ja' && (
          <link href={JAPANESE_FONT_STYLESHEET_HREF} precedence="default" rel="stylesheet" />
        )}
        <div lang={locale}>
          <RouteAwareAppFrame nav={<GlobalNav />}>
            <Outlet />
          </RouteAwareAppFrame>
        </div>
      </AuthProvider>
    </ThemeProvider>
  </IntlProvider>
);

export default LocaleLayout;
