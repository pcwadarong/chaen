import type { ReactNode } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useParams } from 'react-router';

import { QueryProvider } from '@/shared/providers/query-provider';

// 순서는 src/app/layout.tsx와 같아야 합니다. 바뀌면 에러 없이 반응형 규칙이 덮입니다.
import 'chaeditor/styles-lite.css';
import '../../../src/app/fonts.css';
import '../../../src/app/globals.css';
import '../../../styled-system/chaeditor-media.css';
import 'katex/dist/katex.min.css';

export const Layout = ({ children }: { children: ReactNode }) => {
  const { locale } = useParams();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta content="width=device-width, initial-scale=1" name="viewport" />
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
