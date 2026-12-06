/**
 * 글 목록 주소(`/{locale}/articles`)가 읽는 검색 조건 이름입니다.
 * 하나라도 있으면 동적 페이지가, 하나도 없으면 미리 만든 첫 페이지가 응답합니다.
 * `next.config.ts`가 이 파일을 직접 불러오므로 다른 모듈을 import 하지 않습니다.
 */
export const ARTICLES_LIST_QUERY_KEYS = ['q', 'tag', 'page', 'cursor', 'cursorHistory'] as const;

/** 글 목록 주소가 읽는 검색 조건 이름 하나입니다. */
export type ArticlesListQueryKey = (typeof ARTICLES_LIST_QUERY_KEYS)[number];

/**
 * 검색 조건 없는 글 목록 첫 페이지를 미리 만들어 두는 내부 주소입니다.
 * 글 slug 에는 `_`를 쓸 수 없어 글 상세 주소와 겹치지 않습니다.
 */
export const ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME = '/articles/_index';
