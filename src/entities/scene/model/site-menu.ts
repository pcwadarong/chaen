/** 마을에서 메뉴로 바로 가는 자리입니다. `plaza`는 광장이고, 나머지는 그 건물의 문 앞입니다. */
export type VillageStop = 'board' | 'gallery' | 'lab' | 'office' | 'plaza';

/**
 * 3D와 글 화면이 함께 쓰는 메뉴입니다. `stop`은 3D에서 누르면 서는 자리입니다.
 * 기록은 건물이 따로 없어, 기록을 보는 노트가 있는 연구실 앞에 섭니다.
 */
export const SITE_MENU = [
  { id: 'resume', page: '/resume', stop: 'office' },
  { id: 'project', page: '/project', stop: 'lab' },
  { id: 'articles', page: '/articles', stop: 'lab' },
  { id: 'gallery', page: '/gallery', stop: 'gallery' },
  { id: 'guest', page: '/guest', stop: 'board' },
] as const satisfies readonly { id: string; page: string; stop: VillageStop }[];

/** 주소만으로는 3D가 열려서, 글로 열려면 `reading`을 붙여야 하는 페이지입니다. */
const SCENE_FIRST_PAGES: readonly string[] = ['/', '/gallery'];

/**
 * 글 화면의 메뉴에서 갈 주소를 만듭니다. 글로 보던 사람이 메뉴를 눌러도 3D로 넘어가지 않습니다.
 *
 * @param page 페이지의 주소입니다.
 * @returns 글 화면이 열리는 주소입니다.
 */
export const buildReadingHref = (page: string) =>
  SCENE_FIRST_PAGES.includes(page) ? `${page}?reading=1` : page;

/** 메뉴에서 고른 항목입니다. */
type SiteMenuId = (typeof SITE_MENU)[number]['id'];

/**
 * 마을의 정해진 자리에 서는 주소를 만듭니다.
 *
 * @param stop 설 자리입니다.
 * @param from 글 화면으로 돌아갈 때 열 메뉴입니다. 프로젝트와 기록은 같은 연구실 앞이라 자리만으로는 모릅니다.
 */
export const buildVillageHref = (stop: VillageStop, from?: SiteMenuId) =>
  `/?at=${stop}${from ? `&from=${from}` : ''}`;

/**
 * 3D에서 글 화면으로 돌아갈 주소를 찾습니다. `from`은 글 화면의 토글이나 3D의 메뉴가 3D 주소에 적은 값입니다.
 *
 * @param from 3D 주소의 `from`입니다.
 * @param page 적힌 곳이 없을 때 갈 페이지입니다.
 * @returns 글 화면이 열리는 주소입니다.
 */
export const findReadingHref = (from: string | null, page: string) =>
  buildReadingHref(SITE_MENU.find(({ id }) => id === from)?.page ?? page);
