declare module 'virtual:react-router/server-build' {
  import type { ServerBuild } from 'react-router';

  const build: ServerBuild;
  export = build;
}

/** 배포 빌드의 공용 스타일과 마을 진입 모듈입니다. 개발 서버에서는 null입니다. */
declare module 'virtual:first-paint-assets' {
  const assets: { href: string; rules: string; villageModules: string[] } | null;
  export default assets;
}

declare module '*.svg' {
  import type { FC, SVGProps } from 'react';

  const Component: FC<SVGProps<SVGSVGElement>>;
  export default Component;
}

/** 본문 변환 코드의 해시입니다. vite.config.ts가 빌드할 때 넣습니다. */
declare const __BODY_VERSION__: string;

/** 빌드할 때마다 달라지는 값입니다. vite.config.ts가 넣습니다. */
declare const __BUILD_ID__: string;

declare module 'cloudflare:workers' {
  import type { AnyD1Database } from 'drizzle-orm/d1';

  export const env: {
    DB: AnyD1Database;
    /** 공개 주소(files.chaen.work)가 붙은 R2 버킷입니다. article, project, photo를 담습니다. */
    FILES_PUBLIC: R2Bucket;
    /** Worker로만 읽는 R2 버킷입니다. 이력서 PDF와 갤러리 작품을 담습니다. */
    FILES_PRIVATE: R2Bucket;
    /** 방문자 비밀번호 해시에 섞는 비밀 키입니다. DB와 따로 둡니다. */
    /** 관리자 세션 서명과 OTP 비밀값 암호화에 쓰는 비밀 키입니다. */
    BETTER_AUTH_SECRET: string;
    PASSWORD_PEPPER: string;
    /** 해시에 붙이는 비밀 키 이름입니다. 키를 바꿀 때 어떤 키로 만든 해시인지 가립니다. */
    PASSWORD_PEPPER_ID?: string;
    ARTICLE_BODY: {
      get(key: string, options?: { cacheTtl?: number }): Promise<string | null>;
      put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    };
  };
  export const waitUntil: (promise: Promise<unknown>) => void;
}
