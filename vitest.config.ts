import path from 'node:path';

import { configDefaults, coverageConfigDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // 사이트 앱 폴더에도 같은 패키지가 있습니다. 두 벌을 쓰면 Router와 문구 context가 서로를 못 찾습니다.
    dedupe: ['react', 'react-dom', 'react-router', 'use-intl'],
    alias: [
      {
        find: '@',
        replacement: path.resolve(__dirname, './src'),
      },
      {
        find: /^styled-system\/(.*)$/,
        replacement: path.resolve(__dirname, './styled-system/$1'),
      },
      {
        find: 'cloudflare:workers',
        replacement: path.resolve(__dirname, './src/shared/lib/test/cloudflare-workers.ts'),
      },
      {
        find: 'server-only',
        replacement: path.resolve(__dirname, './src/shared/lib/test/server-only.ts'),
      },
      {
        find: /\.svg$/,
        replacement: path.resolve(__dirname, './src/shared/lib/test/svg-component.tsx'),
      },
      {
        find: /\.svg\?url$/,
        replacement: path.resolve(__dirname, './src/shared/lib/test/svg-mock-url.ts'),
      },
    ],
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/shared/lib/test/setup-blob-stream.ts'],
    maxWorkers: 1,
    // Node 25부터 켜진 내장 localStorage가 jsdom의 window.localStorage를 가립니다(파일 경로 없이 쓰면 undefined).
    poolOptions: {
      forks: { execArgv: ['--no-experimental-webstorage'] },
      threads: { execArgv: ['--no-experimental-webstorage'] },
    },
    clearMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    exclude: [...configDefaults.exclude, 'tests/browser/**'],
    coverage: {
      clean: false,
      exclude: [
        ...coverageConfigDefaults.exclude,
        'playwright.config.ts',
        'styled-system/**',
        'tests/browser/**',
        'spike/react-router/app/test/**',
        'spike/react-router/app/test-fixtures/**',
        'src/**/*-e2e-fixture.tsx',
      ],
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'html'],
    },
  },
});
