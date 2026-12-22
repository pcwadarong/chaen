import type { ReactNode } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useParams } from 'react-router';

import { QueryProvider } from '@/shared/providers/query-provider';

import { toMeta } from './seo';

// 순서는 src/app/layout.tsx와 같아야 합니다. 바뀌면 에러 없이 반응형 규칙이 덮입니다.
import 'chaeditor/styles-lite.css';
import '../../../src/app/fonts.css';
import '../../../src/app/globals.css';
import '../../../styled-system/chaeditor-media.css';
import 'katex/dist/katex.min.css';

/** 화면이 값을 정하지 못했을 때(404 등) 쓰는 기본 제목과 설명입니다. */
export const meta = () => toMeta();

export const Layout = ({ children }: { children: ReactNode }) => {
  const { locale } = useParams();

  return (
    <html lang={locale ?? 'ko'} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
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
