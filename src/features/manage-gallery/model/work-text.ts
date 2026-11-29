import type { GalleryArtworkText } from '@/entities/gallery/model/schema';

export const WORK_LOCALES = ['ko', 'en', 'ja', 'fr'] as const;

export type WorkLocale = (typeof WORK_LOCALES)[number];

type LocalizedText = { description: string; title: string };

/**
 * 한 언어의 제목과 설명을 꺼냅니다. 한국어는 바깥 값에 있습니다.
 */
export const getLocalizedText = (text: GalleryArtworkText, locale: WorkLocale): LocalizedText =>
  locale === 'ko'
    ? { description: text.description, title: text.title }
    : (text.translations[locale] ?? { description: '', title: '' });

/**
 * 한 언어의 제목과 설명을 바꿉니다. 모두 비우면 번역을 지워 한국어가 대신 보입니다.
 */
export const setLocalizedText = (
  text: GalleryArtworkText,
  locale: WorkLocale,
  value: LocalizedText,
): GalleryArtworkText => {
  if (locale === 'ko') return { ...text, ...value };

  const { [locale]: _previous, ...translations } = text.translations;

  return {
    ...text,
    translations:
      value.title || value.description ? { ...translations, [locale]: value } : translations,
  };
};
