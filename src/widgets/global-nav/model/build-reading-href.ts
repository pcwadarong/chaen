import type { GlobalNavHref } from '@/widgets/global-nav/ui/navigation-item';

/** 주소만으로는 3D가 열려서, 글로 열려면 `reading`을 붙여야 하는 페이지입니다. */
const SCENE_FIRST_PAGES: readonly GlobalNavHref[] = ['/', '/gallery'];

/**
 * 글 화면의 메뉴에서 갈 주소를 만듭니다. 글로 보던 사람이 메뉴를 눌러도 3D로 넘어가지 않습니다.
 *
 * @param href 메뉴 항목의 주소입니다.
 * @returns 글 화면이 열리는 주소입니다.
 */
export const buildReadingHref = (href: GlobalNavHref) =>
  SCENE_FIRST_PAGES.includes(href) ? `${href}?reading=1` : href;
