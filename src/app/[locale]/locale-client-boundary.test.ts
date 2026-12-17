/* @vitest-environment node */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LOCALE_ROUTE_DIR = path.resolve(process.cwd(), 'src/app/[locale]');

/** `params`를 받지 않아 locale 을 직접 넘길 수 없는 라우트 파일입니다. */
const PARAMLESS_ROUTE_FILES = ['loading.tsx', 'not-found.tsx'];

/**
 * `[locale]` 아래에서 `params`를 받지 않는 모든 라우트 파일 경로를 찾습니다.
 *
 * @returns 저장소 루트 기준 상대 경로 목록입니다.
 */
const findParamlessRouteFiles = (): string[] =>
  readdirSync(LOCALE_ROUTE_DIR, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && PARAMLESS_ROUTE_FILES.includes(entry.name))
    .map(entry => path.relative(process.cwd(), path.join(entry.parentPath, entry.name)));

describe('locale 라우트 클라이언트 경계', () => {
  const routeFiles = findParamlessRouteFiles();

  it.each(PARAMLESS_ROUTE_FILES)('locale 라우트에는 검사할 %s 가 하나 이상 있어야 한다', name => {
    expect(routeFiles.some(file => path.basename(file) === name)).toBe(true);
  });

  it.each(routeFiles)(
    '%s 는 클라이언트 컴포넌트여야 한다. 서버에서 locale 없이 번역을 부르면 그 아래 페이지가 정적 생성에서 빠진다',
    file => {
      const source = readFileSync(path.resolve(process.cwd(), file), 'utf-8');

      expect(source.trimStart().startsWith("'use client';")).toBe(true);
    },
  );
});
