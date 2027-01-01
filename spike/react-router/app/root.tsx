import { type ReactNode, useLayoutEffect } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useParams } from 'react-router';

import { QueryProvider } from '@/shared/providers/query-provider';

import { assetRecoveryScript } from './asset-recovery';
import { toMeta } from './seo';

// chaeditor와 이 앱은 같은 이름의 토큰과 클래스를 써서, 앱의 값이 이기도록 이 순서로 불러옵니다.
// 순서가 바뀌면 에러 없이 반응형 규칙이 덮입니다.
import 'chaeditor/styles-lite.css';
import '../../../src/shared/styles/fonts.css';
import '../../../src/shared/styles/globals.css';
import '../../../styled-system/chaeditor-media.css';
import 'katex/dist/katex.min.css';

/** 화면이 값을 정하지 못했을 때(404 등) 쓰는 기본 제목과 설명입니다. */
export const meta = () => toMeta();

/**
 * 라우터가 시작되기 전에 뒤로 가면 서버가 보낸 데이터와 현재 주소가 어긋납니다.
 * 이때만 이동한 주소의 문서를 다시 받습니다. 같은 문서의 책갈피 이동은 그대로 둡니다.
 */
const earlyNavigationScript = `(() => {
  const route = () => location.pathname + location.search;
  const initial = route();
  const onPop = () => {
    if (route() === initial) return;
    window.__chaenLeaving = true;
    location.reload();
  };
  addEventListener('popstate', onPop);
  addEventListener('chaen:hydrated', () => removeEventListener('popstate', onPop), { once: true });
})()`;

export const Layout = ({ children }: { children: ReactNode }) => {
  const { locale } = useParams();

  useLayoutEffect(() => {
    window.dispatchEvent(new Event('chaen:hydrated'));
  }, []);

  return (
    <html lang={locale ?? 'ko'} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        {/* 아래 파일들보다 먼저 들어야 하므로 맨 앞에 둡니다. */}
        <script dangerouslySetInnerHTML={{ __html: assetRecoveryScript }} />
        <script dangerouslySetInnerHTML={{ __html: earlyNavigationScript }} />
        {/* 노치와 홈 인디케이터 영역까지 채우고, 가장자리는 각 요소가 env(safe-area-inset-*)로 비킵니다.
            cover가 없으면 inset 값이 모두 0이 됩니다. */}
        <meta content="width=device-width, initial-scale=1, viewport-fit=cover" name="viewport" />
        <meta
          content="3UTJWRAv_ZKFjyxdzQSTJ0E4twrRsQ-IBJc86xfFHwQ"
          name="google-site-verification"
        />
        <link href="/favicon.ico" rel="icon" sizes="any" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
};

const Root = () => (
  <QueryProvider>
    <Outlet />
  </QueryProvider>
);

export default Root;
