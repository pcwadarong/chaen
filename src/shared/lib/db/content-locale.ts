/** 번역 표(`*_translations`, `tag_translations`)의 `locale` 열이 받는 값입니다. */
export type ContentLocale = 'ko' | 'en' | 'ja' | 'fr';

/**
 * 요청에서 온 언어 목록을 번역 표의 언어 타입으로 좁힙니다.
 * 값을 거르지 않습니다. 표에 없는 언어는 SQL 조건에서 어떤 행과도 맞지 않아 결과가 그대로 비어서,
 * 따로 걸러 오류를 낼 이유가 없습니다.
 *
 * @param locales - 언어 대체 순서 등 문자열 언어 목록
 * @returns 같은 배열을 번역 표 언어 타입으로 본 값
 */
export const asContentLocales = (locales: readonly string[]) => locales as ContentLocale[];
