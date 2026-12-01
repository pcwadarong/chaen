import type { Metadata } from 'next';
import React, { type ReactNode } from 'react';

import { d2Coding, pretendard, pretendardJp } from '@/app/fonts';
import { QueryProvider } from '@/shared/providers';

// chaeditor와 이 앱은 같은 이름의 토큰과 클래스를 쓰므로, 앱의 값이 이기도록 먼저 불러옵니다.
import 'chaeditor/styles-lite.css';
import './globals.css';
// Panda PostCSS가 globals.css 끝에 앱 스타일을 한 번 더 넣으므로, 그 뒤에 와야 덮이지 않습니다.
import '../../styled-system/chaeditor-media.css';
import 'katex/dist/katex.min.css';

export const metadata: Metadata = {
  verification: {
    google: '3UTJWRAv_ZKFjyxdzQSTJ0E4twrRsQ-IBJc86xfFHwQ',
  },
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

/**
 * 앱 전체를 감싸는 루트 레이아웃입니다.
 */
const RootLayout = ({ children }: RootLayoutProps) => (
  <html
    className={`${pretendard.variable} ${pretendardJp.variable} ${d2Coding.variable}`}
    suppressHydrationWarning
  >
    <body>
      <QueryProvider>{children}</QueryProvider>
    </body>
  </html>
);

export default RootLayout;
