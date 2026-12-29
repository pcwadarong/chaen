import { preload } from 'react-dom';

import type { AppLocale } from '@/i18n/routing';
import { getFontPreloadHrefs } from '@/shared/config/font-assets';

/**
 * 현재 언어의 첫 화면에 필요한 글꼴 조각을 미리 받게 합니다.
 *
 * @param locale - 화면 언어입니다.
 */
export const preloadFonts = (locale: AppLocale) => {
  for (const href of getFontPreloadHrefs(locale)) {
    preload(href, { as: 'font', crossOrigin: 'anonymous', type: 'font/woff2' });
  }
};
