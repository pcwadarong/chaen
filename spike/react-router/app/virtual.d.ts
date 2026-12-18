declare module 'virtual:react-router/server-build' {
  import type { ServerBuild } from 'react-router';

  const build: ServerBuild;
  export = build;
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
    ARTICLE_BODY: {
      get(key: string, options?: { cacheTtl?: number }): Promise<string | null>;
      put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    };
  };
  export const waitUntil: (promise: Promise<unknown>) => void;
}
