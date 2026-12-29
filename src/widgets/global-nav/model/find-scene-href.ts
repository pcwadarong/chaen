type SearchParams = { get: (name: string) => string | null } | null;

/** 글 화면이 따로 있는 페이지입니다. 이 검색 조건이 있으면 이미 3D입니다. */
const SCENE_PAGES: Record<string, string> = { '/project': 'lab', '/resume': 'office' };

/**
 * 지금 글 화면과 짝인 3D 화면의 주소를 찾습니다.
 *
 * @param pathname 언어를 뺀 주소입니다.
 * @param searchParams 검색 조건입니다.
 * @returns 3D 화면의 주소입니다. 짝이 없거나 이미 3D이면 null입니다.
 */
export const findSceneHref = (pathname: string, searchParams: SearchParams) => {
  if (Object.hasOwn(SCENE_PAGES, pathname)) {
    const flag = SCENE_PAGES[pathname];

    return searchParams?.get(flag) === '1' ? null : `${pathname}?${flag}=1`;
  }

  // 마을, 로비, 전시실은 3D가 기본이고 `reading`이 있을 때만 글 화면입니다.
  const isSceneFirst = pathname === '/' || /^\/gallery(\/[^/]+)?$/.test(pathname);

  return isSceneFirst && searchParams?.get('reading') === '1' ? pathname : null;
};
