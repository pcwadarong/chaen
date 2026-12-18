/**
 * Next 타입 검사용 선언입니다. 실제 값은 Cloudflare Worker가 넣고,
 * 시험 앱은 `spike/react-router/app/virtual.d.ts`에 같은 선언을 둡니다.
 */
declare module 'cloudflare:workers' {
  import type { AnyD1Database } from 'drizzle-orm/d1';

  export const env: {
    DB: AnyD1Database;
  };
}
