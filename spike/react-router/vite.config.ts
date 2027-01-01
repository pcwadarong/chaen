import { createHash, randomUUID } from 'node:crypto';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, type Plugin } from 'vite';
import svgr from 'vite-plugin-svgr';

import { splitStylesheet } from './app/first-paint/split-stylesheet.ts';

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

/** `import 'server-only'`가 든 파일이 브라우저 코드에 섞이면 빌드를 멈춥니다. */
const serverOnly = (): Plugin => ({
  name: 'site-server-only',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source !== 'server-only') return null;
    if (this.environment.name === 'client') {
      this.error(`서버 전용 파일을 브라우저 코드에서 불러왔습니다: ${importer}`);
    }

    return shim('empty.ts');
  },
});

/** 본문은 서버에서 HTML로 만들어 보내므로, 브라우저 쪽 마크다운 변환기를 뺍니다. */
const serverOnlyMarkdown = (): Plugin => ({
  name: 'spike-server-only-markdown',
  enforce: 'pre',
  resolveId(source, importer) {
    // 화면은 모두 서버가 만든 HTML을 씁니다. alias가 먼저 실행되어 경로 끝으로 비교합니다.
    if (source.endsWith('/shared/ui/markdown/markdown-renderer')) {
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
    }

    return null;
  },
});

/**
 * 첫 화면에 쓰는 외관과 방문자마다 달라지는 착장에만 gzip 파일을 추가합니다.
 * 원본 GLB는 편집기와 압축을 풀 수 없는 브라우저에서 계속 사용합니다.
 */
const packVillageModels = (): Plugin => ({
  name: 'pack-village-models',
  generateBundle() {
    if (this.environment.name !== 'client') return;
    const cwd = path.join(root, 'public');
    for (const file of globSync(['models/village_place_*.glb', 'models/closet/*/*.glb'], { cwd })) {
      const source = gzipSync(readFileSync(path.join(cwd, file)));
      this.emitFile({ fileName: file + '.gz', source, type: 'asset' });
    }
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
    const source = ['assets', 'decoders', 'fonts', 'models', 'sounds', 'textures', 'typography']
      .map(folder => `/${folder}/*\n  Cache-Control: public, max-age=31536000, immutable\n`)
      .join('');
    this.emitFile({ fileName: '_headers', source, type: 'asset' });
  },
});

/**
 * 마을 HTML에 넣을 스타일과 미리 받을 모듈을 브라우저 빌드에서 서버 빌드로 넘깁니다.
 * 개발 서버에서는 원래대로 전체 스타일을 기다리고 동적 import로만 캔버스를 엽니다.
 */
const firstPaintAssets = (): Plugin => {
  let villageModules: string[] = [];
  return {
    name: 'site-first-paint-assets',
    sharedDuringBuild: true,
    generateBundle(_, bundle) {
      if (this.environment.name !== 'client') return;
      const canvas = path.join(root, 'src/widgets/village/ui/village-canvas.tsx');
      const entry = Object.values(bundle).find(
        chunk => chunk.type === 'chunk' && chunk.facadeModuleId === canvas,
      );
      if (entry?.type !== 'chunk') this.error('마을 캔버스의 진입 모듈이 없습니다.');

      // 정적 의존성을 모두 당기면 전체 스타일이 늦게 옵니다. 캔버스와 가장 큰 모듈(현재 PlayCanvas)만 고릅니다.
      const [largest] = entry.imports
        .map(file => bundle[file])
        .filter(chunk => chunk?.type === 'chunk')
        .sort((a, b) => b.code.length - a.code.length);
      villageModules = ['/' + entry.fileName];
      if (largest) villageModules.push('/' + largest.fileName);
    },
    resolveId: source => (source === 'virtual:first-paint-assets' ? `\0${source}` : null),
    load(id) {
      if (id !== '\0virtual:first-paint-assets') return null;
      if (this.environment.mode !== 'build') return 'export default null;';

      const { environments, root: base } = this.environment.getTopLevelConfig();
      const cwd = path.resolve(base, environments.client.build.outDir);
      const files = globSync('assets/root-*.css', { cwd });
      if (files.length !== 1) {
        this.error(`공용 스타일시트가 하나여야 합니다: ${cwd} ${files.join(', ') || '없음'}`);
      }
      const rules = splitStylesheet(readFileSync(path.join(cwd, files[0]), 'utf8'));

      // 객체로 적으면 Worker가 시작할 때마다 전부 해석합니다. 글자로 두고 처음 쓸 때 풉니다.
      return `export default ${JSON.stringify({ href: `/${files[0]}`, rules: JSON.stringify(rules), villageModules })};`;
    },
  };
};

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
      'src/i18n/*.{ts,tsx}',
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
  },
  plugins: [
    serverActions(),
    serverOnly(),
    serverOnlyMarkdown(),
    svgr({ include: '**/*.svg', svgrOptions: { exportType: 'default' } }),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    reactRouter(),
    packVillageModels(),
    staticHeaders(),
    firstPaintAssets(),
    bundleReport(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router', '@tanstack/react-query', 'use-intl'],
    alias: [
      { find: /^shiki$/, replacement: shim('shiki.ts') },
      { find: /^@\//, replacement: `${path.join(root, 'src')}/` },
      { find: /^styled-system\//, replacement: `${path.join(root, 'styled-system')}/` },
    ],
  },
  server: { fs: { allow: [root] } },
});
