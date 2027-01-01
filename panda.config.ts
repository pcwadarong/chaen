import { defineConfig } from '@pandacss/dev';
import { LAYOUT_WIDTHS } from './src/shared/config/layout';
import { viewportMediaQuery } from './src/shared/config/responsive';

export default defineConfig({
  preflight: true,
  jsxFramework: 'react',
  outdir: 'styled-system',
  strictTokens: true,
  gitignore: false,
  cssVarRoot: ':where(:root, :host)',
  // 라우트 파일도 css()를 씁니다. 빠뜨리면 에러 없이 그 화면의 스타일만 사라집니다.
  include: ['./src/**/*.{js,jsx,ts,tsx}', './spike/react-router/app/**/*.{ts,tsx}'],
  exclude: [
    './styled-system/**/*',
    './src/**/*.test.{js,jsx,ts,tsx}',
    './src/**/*.spec.{js,jsx,ts,tsx}',
    './spike/react-router/app/**/*.test.{ts,tsx}',
  ],
  // chaeditor 버튼은 `px_3 px_0`을 함께 씁니다. 앱에 `.px_0`이 없으면 뒤에 실린 앱의 `.px_3`이 이겨 아이콘 버튼이 넓어집니다.
  staticCss: { css: [{ properties: { paddingInline: ['0'] } }] },
  conditions: {
    extend: {
      dark: '[data-theme="dark"] &',
      desktopDown: `@media ${viewportMediaQuery.desktopDown}`,
      desktopUp: `@media ${viewportMediaQuery.desktopUp}`,
      mobileLargeDown: `@media ${viewportMediaQuery.mobileLargeDown}`,
      mobileLargeUp: `@media ${viewportMediaQuery.mobileLargeUp}`,
      mobileSmallDown: `@media ${viewportMediaQuery.mobileSmallDown}`,
      tabletDown: `@media ${viewportMediaQuery.tabletDown}`,
      tabletUp: `@media ${viewportMediaQuery.tabletUp}`,
    },
  },
  theme: {
    extend: {
      tokens: {
        fontSizes: {
          32: { value: '2rem' },
        },
        fonts: {
          sans: {
            value:
              "var(--font-pretendard), -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Segoe UI', sans-serif",
          },
          sansJa: {
            value:
              "var(--font-pretendard-jp), var(--font-pretendard), -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Yu Gothic', 'Meiryo', sans-serif",
          },
          mono: {
            value:
              "var(--font-d2coding), 'SFMono-Regular', 'JetBrains Mono', Consolas, 'Liberation Mono', monospace",
          },
        },
        sizes: {
          contentCompact: {
            value: `${LAYOUT_WIDTHS.contentCompact}px`,
          },
          contentWide: {
            value: `${LAYOUT_WIDTHS.contentWide}px`,
          },
        },
        shadows: {
          floating: {
            value: '0 18px 32px rgb(15 23 42 / 0.18)',
          },
        },
      },
      semanticTokens: {
        colors: {
          surface: {
            value: {
              base: '{colors.white}',
              _dark: '{colors.zinc.900}',
            },
          },
          appBackdrop: {
            value: {
              base: '{colors.zinc.50}',
              _dark: '{colors.zinc.950}',
            },
          },
          surfaceMuted: {
            value: {
              base: '{colors.zinc.100}',
              _dark: '{colors.zinc.800}',
            },
          },
          surfaceStrong: {
            value: {
              base: '{colors.zinc.200}',
              _dark: '{colors.zinc.700}',
            },
          },
          text: {
            value: {
              base: '{colors.zinc.900}',
              _dark: '{colors.zinc.50}',
            },
          },
          muted: {
            value: {
              base: '{colors.zinc.500}',
              _dark: '{colors.zinc.400}',
            },
          },
          border: {
            value: {
              base: '{colors.zinc.300}',
              _dark: '{colors.zinc.600}',
            },
          },
          borderStrong: {
            value: {
              base: '{colors.zinc.400}',
              _dark: '{colors.zinc.500}',
            },
          },
          primary: {
            value: {
              base: '{colors.blue.500}',
              _dark: '{colors.blue.300}',
            },
          },
          primarySubtle: {
            value: {
              base: '{colors.blue.50}',
              _dark: '{colors.blue.900}',
            },
          },
          primaryMuted: {
            value: {
              base: '{colors.blue.100}',
              _dark: '{colors.blue.800}',
            },
          },
          primaryContrast: {
            value: {
              base: '{colors.white}',
              _dark: '{colors.zinc.900}',
            },
          },
          focusRing: {
            value: {
              base: '{colors.blue.100}',
              _dark: '{colors.blue.900}',
            },
          },
          textSubtle: {
            value: {
              base: '{colors.zinc.600}',
              _dark: '{colors.zinc.300}',
            },
          },
          success: {
            value: {
              base: '{colors.green.500}',
              _dark: '{colors.green.400}',
            },
          },
          error: {
            value: {
              base: '{colors.red.500}',
              _dark: '{colors.red.400}',
            },
          },
        },
      },
    },
  },
});
