/**
 * Next 타입 검사용 선언입니다. 실제 값은 Cloudflare Worker가 넣고,
 * 시험 앱은 `spike/react-router/app/virtual.d.ts`에 같은 선언을 둡니다.
 */
declare module 'cloudflare:workers' {
  import type { AnyD1Database } from 'drizzle-orm/d1';

  export const env: {
    DB: AnyD1Database;
    /** 방문자 비밀번호 해시에 섞는 비밀 키입니다. DB와 따로 둡니다. */
    PASSWORD_PEPPER: string;
    /** 해시에 붙이는 비밀 키 이름입니다. 키를 바꿀 때 어떤 키로 만든 해시인지 가립니다. */
    PASSWORD_PEPPER_ID?: string;
  };
}
