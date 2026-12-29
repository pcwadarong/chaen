import { buildVillageHref } from '@/entities/scene/model/site-menu';

type SearchParams = { get: (name: string) => string | null } | null;

/** 글 화면이 따로 있는 페이지입니다. 이 검색 조건이 있으면 이미 3D입니다. */
const SCENE_PAGES: Record<string, string> = { '/project': 'lab', '/resume': 'office' };

/**
 * 다른 페이지와 3D를 함께 쓰는 페이지입니다. 기록은 연구실의 노트, 방명록은 마을의 게시판에 있습니다.
 * `from`은 3D에서 돌아올 페이지입니다(`findReadingHref`).
 */
const SHARED_SCENES: Record<string, string> = {
  '/articles': '/project?lab=1&from=articles',
  '/guest': `${buildVillageHref('board')}&from=guest`,
};

/** 마을, 로비, 전시실은 3D가 기본이고 `reading`이 있을 때만 글 화면입니다. */
const isSceneFirst = (pathname: string) =>
  pathname === '/' || /^\/gallery(\/[^/]+)?$/.test(pathname);

/**
 * 지금 3D 화면을 보고 있는지 봅니다.
 *
 * @param pathname 언어를 뺀 주소입니다.
 * @param searchParams 검색 조건입니다.
 */
export const isScenePage = (pathname: string, searchParams: SearchParams) =>
  Object.hasOwn(SCENE_PAGES, pathname)
    ? searchParams?.get(SCENE_PAGES[pathname]) === '1'
    : isSceneFirst(pathname) && searchParams?.get('reading') !== '1';

/**
 * 지금 글 화면과 짝인 3D 화면의 주소를 찾습니다.
 *
 * @param pathname 언어를 뺀 주소입니다.
 * @param searchParams 검색 조건입니다.
 * @returns 3D 화면의 주소입니다. 짝이 없거나 이미 3D이면 null입니다.
 */
export const findSceneHref = (pathname: string, searchParams: SearchParams) => {
  if (isScenePage(pathname, searchParams)) return null;
  if (Object.hasOwn(SHARED_SCENES, pathname)) return SHARED_SCENES[pathname];
  if (Object.hasOwn(SCENE_PAGES, pathname)) return `${pathname}?${SCENE_PAGES[pathname]}=1`;

  return isSceneFirst(pathname) ? pathname : null;
};
