import type { GalleryArtworkText } from '@/entities/gallery/model/schema';

/**
 * 방문자 언어의 이름과 설명을 고릅니다. 비어 있는 항목은 한국어로 채웁니다.
 */
export const resolveArtworkText = (
  { description, title, translations }: Omit<GalleryArtworkText, 'period'>,
  locale: string,
) => {
  const translation = translations[locale as keyof typeof translations];

  return {
    description: translation?.description || description,
    title: translation?.title || title,
  };
};
