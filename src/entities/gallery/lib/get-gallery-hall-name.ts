import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { type AppLocale, defaultLocale, isValidLocale } from '@/i18n/routing';

import 'server-only';

/**
 * 번역 메시지는 모든 페이지의 소스에 실립니다. 관 이름은 페이지가 필요한 만큼만 서버에서 넣습니다.
 * 로비는 모든 관의 문 위에 이름을 쓰고, 관 페이지의 제목은 코드가 없는 사람도 보는 공통 제목을 씁니다.
 */
const GALLERY_HALL_NAMES: Record<GalleryHallId, Record<AppLocale, string>> = {
  commission: { en: 'Commercial', fr: 'Commercial', ja: 'Commercial', ko: 'Commercial' },
  illustration: { en: 'Illustration', fr: 'Illustration', ja: 'Illustration', ko: 'Illustration' },
  photo: { en: 'Photography', fr: 'Photography', ja: 'Photography', ko: 'Photography' },
  portfolio: { en: 'Office', fr: 'Bureau', ja: 'オフィス', ko: '사무실' },
};

/**
 * 방문자에게 보여줄 관 이름을 돌려줍니다.
 */
export const getGalleryHallName = (hallId: GalleryHallId, locale: string): string =>
  GALLERY_HALL_NAMES[hallId][isValidLocale(locale) ? locale : defaultLocale];
