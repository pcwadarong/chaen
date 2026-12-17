/**
 * @vitest-environment node
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const localeRoot = path.resolve('src/app/[locale]');
const fallbackFiles = readdirSync(localeRoot, { encoding: 'utf8', recursive: true }).filter(file =>
  /(?:^|[\\/])(?:loading|not-found)\.tsx$/.test(file),
);

describe('공개 페이지 정적 생성', () => {
  // 서버 컴포넌트에서 locale 없이 번역을 부르면 빌드 오류 없이 페이지가 방문마다 새로 만들어집니다.
  it.each(fallbackFiles)('번역을 쓰는 %s는 클라이언트 컴포넌트여야 한다', file => {
    const source = readFileSync(path.join(localeRoot, file), 'utf8');

    if (source.includes("from 'next-intl'")) expect(source).toMatch(/^'use client';/);
  });
});
