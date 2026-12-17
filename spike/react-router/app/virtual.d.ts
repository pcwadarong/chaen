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

declare module 'cloudflare:workers' {
  export const env: {
    ARTICLE_BODY: {
      get(key: string, options?: { cacheTtl?: number }): Promise<string | null>;
      put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    };
  };
  export const waitUntil: (promise: Promise<unknown>) => void;
}
