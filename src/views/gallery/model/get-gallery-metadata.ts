import { getTranslations } from '@/i18n/get-translations';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
/**
 * 로비와 전시관의 메타데이터를 생성합니다. 링크를 받은 사람만 찾아오도록 검색 노출을 막고,
 * 코드가 없는 사람에게 관 이름이 보이지 않도록 관에서도 로비 제목을 씁니다.
 *
 * @param input.locale 화면 언어입니다.
 * @returns 갤러리 화면의 메타데이터입니다.
 */
export const getGalleryMetadata = async ({ locale }: { locale: string }): Promise<PageMetadata> => {
  const t = await getTranslations({ locale, namespace: 'Gallery' });

  return { robots: { follow: false, index: false }, title: t('lobbyTitle') };
};
