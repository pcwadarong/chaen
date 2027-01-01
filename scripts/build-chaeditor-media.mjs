import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { collectMissingMediaRules } from './lib/collect-missing-media-rules.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const outputPath = path.join(root, 'styled-system', 'chaeditor-media.css');

/**
 * chaeditor의 반응형 규칙과 자식, 상태를 고르는 규칙 중 앱에 없는 것만 앱 스타일 뒤에 다시 싣습니다.
 *
 * 두 패키지 모두 Panda라 기본 클래스 이름이 같습니다. chaeditor를 먼저 불러오면
 * `d_flex md:d_grid`에서 뒤에 오는 앱의 `.d_flex`가 `md:d_grid`를 덮고, 나중에 불러오면
 * 반대로 앱의 반응형 규칙이 덮입니다. 본문 간격(`.본문 > * + *`)도 같은 이유로 앱의 `.m_0`에 덮입니다.
 * 앱에 없는 클래스만 다시 실으면 앱 화면은 건드리지 않습니다.
 */
const build = () => {
  const appCss = fs.readFileSync(path.join(root, 'styled-system', 'styles.css'), 'utf8');
  const packageCss = fs.readFileSync(require.resolve('chaeditor/styles-lite.css'), 'utf8');

  fs.writeFileSync(
    outputPath,
    `@layer utilities {\n${collectMissingMediaRules({ appCss, packageCss }).join('\n')}\n}\n`,
  );
};

build();
