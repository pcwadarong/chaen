import type { Metadata, Viewport } from 'next';
import React, { type ReactNode } from 'react';

import { QueryProvider } from '@/shared/providers';

// chaeditor와 이 앱은 같은 이름의 토큰과 클래스를 쓰므로, 앱의 값이 이기도록 먼저 불러옵니다.
import 'chaeditor/styles-lite.css';
import './fonts.css';
import './globals.css';
// Panda PostCSS가 globals.css 끝에 앱 스타일을 한 번 더 넣으므로, 그 뒤에 와야 덮이지 않습니다.
import '../../styled-system/chaeditor-media.css';
import 'katex/dist/katex.min.css';

export const metadata: Metadata = {
  verification: {
    google: '3UTJWRAv_ZKFjyxdzQSTJ0E4twrRsQ-IBJc86xfFHwQ',
  },
};

/**
 * 노치와 홈 인디케이터 영역까지 화면을 채우고, 가장자리 여백은 각 요소가 `env(safe-area-inset-*)`로 비킵니다.
 * `cover`가 없으면 iOS가 가로 화면 양옆을 빈 띠로 남기고 inset 값도 모두 0이 됩니다.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

/**
 * 앱 전체를 감싸는 루트 레이아웃입니다.
 */
const RootLayout = ({ children }: RootLayoutProps) => (
  <html suppressHydrationWarning>
    <body>
      <QueryProvider>{children}</QueryProvider>
    </body>
  </html>
);

export default RootLayout;
