/**
 * 루트 타입 검사용 선언입니다. 실제 값은 Cloudflare Worker가 넣고,
 * 사이트 앱은 `spike/react-router/app/virtual.d.ts`에 같은 선언을 둡니다.
 */
declare module 'cloudflare:workers' {
  import type { AnyD1Database } from 'drizzle-orm/d1';

  import type { FilesBucket } from '@/shared/lib/storage/r2-files';

  export const env: {
    DB: AnyD1Database;
    /** 공개 주소(files.chaen.work)가 붙은 R2 버킷입니다. article, project, photo를 담습니다. */
    FILES_PUBLIC: FilesBucket;
    /** Worker로만 읽는 R2 버킷입니다. 이력서 PDF와 갤러리 작품을 담습니다. */
    FILES_PRIVATE: FilesBucket;
    /** 방문자 비밀번호 해시에 섞는 비밀 키입니다. DB와 따로 둡니다. */
    /** 관리자 세션 서명과 OTP 비밀값 암호화에 쓰는 비밀 키입니다. */
    BETTER_AUTH_SECRET: string;
    PASSWORD_PEPPER: string;
    /** 해시에 붙이는 비밀 키 이름입니다. 키를 바꿀 때 어떤 키로 만든 해시인지 가립니다. */
    PASSWORD_PEPPER_ID?: string;
  };
  export const waitUntil: (promise: Promise<unknown>) => void;
}
