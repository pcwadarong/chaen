import type { AppLocale } from '@/i18n/routing';

/**
 * `public/fonts` 조각의 버전입니다. `scripts/build-fonts.mjs`의 `FONT_VERSION`과 같아야 합니다.
 */
const FONT_VERSION = 'v1';

/**
 * 일본어 글자 조각의 `@font-face` 목록입니다.
 * 다른 언어 방문자가 받지 않도록 전역 CSS에 넣지 않고, 일본어가 나오는 레이아웃에서만 연결합니다.
 */
export const JAPANESE_FONT_STYLESHEET_HREF = `/fonts/sans-jp.${FONT_VERSION}.css`;

const LATIN_SLICE = `/fonts/sans-latin.${FONT_VERSION}.woff2`;

const LOCALE_SLICES: Record<AppLocale, readonly string[]> = {
  en: [],
  fr: [],
  ja: [`/fonts/sans-jp-core.${FONT_VERSION}.woff2`],
  ko: [`/fonts/sans-ko-core.${FONT_VERSION}.woff2`],
};

/**
 * 첫 화면에서 미리 받을 글꼴 조각의 주소를 반환합니다.
 * 나머지 조각은 화면에 그 글자가 나올 때 브라우저가 `unicode-range`를 보고 받습니다.
 *
 * @param locale - 화면 언어입니다.
 * @returns 라틴 조각과 그 언어의 자주 쓰는 글자 조각 주소 목록입니다.
 */
export const getFontPreloadHrefs = (locale: AppLocale): readonly string[] => [
  LATIN_SLICE,
  ...LOCALE_SLICES[locale],
];
