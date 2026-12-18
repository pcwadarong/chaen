import { type Column, type SQL, sql } from 'drizzle-orm';

/**
 * 언어 대체 순서대로 정렬하는 SQL 식을 만듭니다. 순서에 없는 언어는 맨 뒤로 갑니다.
 * Supabase 함수가 `unnest(...) with ordinality`로 하던 우선순위를 대신합니다.
 *
 * @param column - 언어 값이 든 열
 * @param localeChain - 먼저 고를 언어부터 나열한 목록
 * @returns `ORDER BY`에 넣을 SQL 식
 */
export const localePriority = (column: Column, localeChain: readonly string[]): SQL =>
  sql`case ${column} ${sql.join(
    localeChain.map((locale, index) => sql`when ${locale} then ${index}`),
    sql` `,
  )} else ${localeChain.length} end`;
