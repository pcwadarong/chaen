import { useTranslations } from 'use-intl';

import { buildReadingHref, buildVillageHref, SITE_MENU } from '@/entities/scene/model/site-menu';

/**
 * 3D 화면의 메뉴 항목을 만듭니다. 누르면 마을의 그 건물 앞에 서고, 거기서 글 화면으로 바꾸면 고른 페이지가 열립니다.
 *
 * @param isSceneless 3D를 그리지 못한 화면이면 참입니다. 마을도 그릴 수 없으므로 글 화면으로 보냅니다.
 */
export const useSceneMenu = (isSceneless = false) => {
  const t = useTranslations('Navigation');

  return SITE_MENU.map(({ id, page, stop }) => ({
    href: isSceneless ? buildReadingHref(page) : buildVillageHref(stop, id),
    id,
    label: t(id),
  }));
};
