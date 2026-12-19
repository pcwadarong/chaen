import { createHash, randomUUID } from 'node:crypto';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, type Plugin } from 'vite';
import svgr from 'vite-plugin-svgr';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const shim = (name: string) => path.join(here, 'app/shims', name);

/**
 * 'use server' 파일을 브라우저 쪽에서는 `/_action` 호출로 바꿉니다.
 * 서버 쪽 허용 목록(app/routes/action.ts)에 없는 함수는 실행되지 않습니다.
 */
const serverActions = (): Plugin => ({
  name: 'spike-server-actions',
  enforce: 'pre',
  transform(code, id) {
    if (this.environment.name !== 'client' || !/^\s*['"]use server['"]/.test(code)) return null;
    if (id.includes('node_modules')) return null;

    const names = [...code.matchAll(/^export const (\w+)/gm)].map(match => match[1]);

    return {
      code: [
        `import { callAction } from ${JSON.stringify(path.join(here, 'app/call-action.ts'))};`,
        ...names.map(
          name => `export const ${name} = (...args) => callAction(${JSON.stringify(name)}, args);`,
        ),
      ].join('\n'),
      map: null,
    };
  },
});

/**
 * 브라우저에서도 그려지는 컴포넌트는 `async`일 수 없어서, 기다리는 방식을 React의 `use`로 바꿉니다.
 * `use`는 서버 컴포넌트에서도 되므로, 실제로 옮길 때는 운영 파일을 이렇게 고치면 됩니다.
 */
const asyncComponents = (): Plugin => ({
  name: 'spike-async-components',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/src/views/project/ui/project-detail-page.tsx')) return null;

    const changed = code
      .replaceAll('= async ({', '= ({')
      .replaceAll('await initialArchivePagePromise', 'use(initialArchivePagePromise)');
    if (changed.split('use(initialArchivePagePromise)').length !== 3 || /\bawait /.test(changed)) {
      this.error(
        'project-detail-page.tsx가 바뀌었습니다. async 컴포넌트를 바꾸는 규칙을 확인하세요.',
      );
    }

    return { code: `import { use } from 'react';\n${changed}`, map: null };
  },
});

const interactiveMarkdown =
  /\/shared\/ui\/markdown\/(link-embed-card|markdown-(gallery|image|mermaid|spoiler-button))$/;

/** 본문은 서버에서 HTML로 만들어 보내므로, 브라우저 쪽 마크다운 변환기를 뺍니다. */
const serverOnlyMarkdown = (): Plugin => ({
  name: 'spike-server-only-markdown',
  enforce: 'pre',
  resolveId(source, importer) {
    // 본문을 HTML로 만드는 파일만 진짜 변환기를 씁니다. alias가 먼저 실행되어 경로 끝으로 비교합니다.
    if (
      source.endsWith('/shared/ui/markdown/markdown-renderer') &&
      !importer?.endsWith('/app/render-markdown.server.tsx')
    ) {
      return shim('markdown-renderer.tsx');
    }
    // mermaid는 브라우저에서만 그리므로 Worker에 넣지 않습니다.
    if (this.environment.name !== 'client') {
      if (source === 'mermaid') return shim('empty.ts');
      if (
        source.endsWith('/pdf-file/api/create-pdf-download-log') &&
        !importer?.includes('/app/shims/')
      ) {
        return shim('create-pdf-download-log.server.ts');
      }

      // 본문 변환기가 쓰는 컴포넌트에만 표시를 남깁니다. 갤러리 안의 이미지는 갤러리가 함께 연결합니다.
      return importer?.includes('/src/shared/lib/markdown/') && interactiveMarkdown.test(source)
        ? path.join(here, 'app/islands/markers.server.tsx')
        : null;
    }

    return null;
  },
});

/**
 * 파일 이름에 버전이나 해시가 있는 정적 파일을 브라우저가 1년 동안 다시 묻지 않게 합니다.
 * `public/`에 두면 운영 사이트에도 올라가므로 빌드 결과에만 만듭니다.
 */
const staticHeaders = (): Plugin => ({
  name: 'spike-static-headers',
  generateBundle() {
    if (this.environment.name !== 'client') return;
    const source = ['assets', 'decoders', 'fonts', 'models', 'textures']
      .map(folder => `/${folder}/*\n  Cache-Control: public, max-age=31536000, immutable\n`)
      .join('');
    this.emitFile({ fileName: '_headers', source, type: 'asset' });
  },
});

/** `REPORT=1`일 때 브라우저용 파일마다 어떤 패키지가 얼마나 들었는지 적습니다. */
const bundleReport = (): Plugin => ({
  name: 'spike-bundle-report',
  generateBundle(_options, bundle) {
    if (!process.env.REPORT || this.environment.name !== 'client') return;
    const report = Object.values(bundle).flatMap(chunk =>
      chunk.type === 'chunk'
        ? [
            {
              dynamicImports: chunk.dynamicImports,
              file: chunk.fileName,
              imports: chunk.imports,
              modules: Object.entries(chunk.modules).map(([id, module]) => [
                id,
                module.renderedLength,
              ]),
              size: chunk.code.length,
            },
          ]
        : [],
    );
    writeFileSync(process.env.REPORT, JSON.stringify(report));
  },
});

/**
 * 본문 HTML에 영향을 주는 파일의 해시입니다. 손으로 올리는 버전 번호는 잊으면 에러 없이 옛 본문이 남습니다.
 * 영향이 없는 변경에도 본문을 한 번 더 만들 수 있지만, 빠뜨리는 것보다 안전합니다.
 */
const bodyVersion = () => {
  const files = globSync(
    [
      'messages/*.json',
      'panda.config.ts',
      'pnpm-lock.yaml',
      'spike/react-router/app/islands/*',
      'spike/react-router/app/render-markdown.server.tsx',
      'spike/react-router/app/shims/*',
      'spike/react-router/pnpm-lock.yaml',
      'spike/react-router/vite.config.ts',
      'src/entities/editor-core/**/*.{ts,tsx}',
      'src/features/edit-markdown-adapter/**/*.{ts,tsx}',
      'src/shared/{lib,ui}/**/*.{ts,tsx}',
    ],
    { cwd: root },
  ).filter(file => !/\.test\./.test(file));
  const hash = createHash('sha256').update(JSON.stringify(publicEnv));
  for (const file of files.sort()) hash.update(file).update(readFileSync(path.join(root, file)));

  return hash.digest('hex').slice(0, 16);
};

const publicEnv = Object.fromEntries(
  Object.entries(process.env)
    .filter(([key]) => key.startsWith('NEXT_PUBLIC_'))
    .map(([key, value]) => [`process.env.${key}`, JSON.stringify(value)]),
);

export default defineConfig({
  publicDir: path.join(root, 'public'),
  // Panda가 문자열을 잘못 읽어 만든 `all: true` 같은 규칙을 압축기가 건너뛰게 합니다.
  css: { lightningcss: { errorRecovery: true } },
  define: {
    ...publicEnv,
    __BODY_VERSION__: JSON.stringify(bodyVersion()),
    __BUILD_ID__: JSON.stringify(randomUUID()),
    'process.env.SUPABASE_ADMIN_USER_ID': 'undefined',
  },
  plugins: [
    serverActions(),
    asyncComponents(),
    serverOnlyMarkdown(),
    svgr({ include: '**/*.svg', svgrOptions: { exportType: 'default' } }),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    reactRouter(),
    staticHeaders(),
    bundleReport(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router', '@tanstack/react-query', 'use-intl'],
    alias: [
      { find: /^next-intl$/, replacement: shim('next-intl.tsx') },
      { find: /^next-intl\/server$/, replacement: shim('next-intl-server.ts') },
      { find: /^next-intl\/routing$/, replacement: shim('next-intl-routing.ts') },
      { find: /^next-intl\/navigation$/, replacement: shim('next-intl-navigation.tsx') },
      { find: /^next\/link$/, replacement: shim('next-link.tsx') },
      { find: /^next\/image$/, replacement: shim('next-image.tsx') },
      { find: /^next\/navigation$/, replacement: shim('next-navigation.ts') },
      { find: /^next\/cache$/, replacement: shim('next-cache.ts') },
      { find: /^next\/headers$/, replacement: shim('next-headers.ts') },
      { find: /^next\/server$/, replacement: shim('next-server.ts') },
      { find: /^server-only$/, replacement: shim('empty.ts') },
      { find: /^shiki$/, replacement: shim('shiki.ts') },
      { find: /^@\//, replacement: `${path.join(root, 'src')}/` },
      { find: /^styled-system\//, replacement: `${path.join(root, 'styled-system')}/` },
    ],
  },
  server: { fs: { allow: [root] } },
});
