/* @vitest-environment node */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LOCALE_ROUTE_DIR = path.resolve(process.cwd(), 'src/app/[locale]');

/**
 * `[locale]` 아래의 모든 loading.tsx 경로를 찾습니다.
 *
 * @returns 저장소 루트 기준 상대 경로 목록입니다.
 */
const findLocaleLoadingFiles = (): string[] =>
  readdirSync(LOCALE_ROUTE_DIR, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name === 'loading.tsx')
    .map(entry => path.relative(process.cwd(), path.join(entry.parentPath, entry.name)));

describe('locale 라우트 loading 경계', () => {
  const loadingFiles = findLocaleLoadingFiles();

  it('locale 라우트에는 검사할 loading.tsx 가 하나 이상 있어야 한다', () => {
    expect(loadingFiles.length).toBeGreaterThan(0);
  });

  it.each(loadingFiles)(
    '%s 는 클라이언트 컴포넌트여야 한다. 서버에서 locale 없이 번역을 부르면 모든 페이지가 정적 생성에서 빠진다',
    file => {
      const source = readFileSync(path.resolve(process.cwd(), file), 'utf-8');

      expect(source.trimStart().startsWith("'use client';")).toBe(true);
    },
  );
});
