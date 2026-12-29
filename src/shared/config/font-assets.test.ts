// @vitest-environment node

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { locales } from '@/i18n/routing';
import { getFontPreloadHrefs, JAPANESE_FONT_STYLESHEET_HREF } from '@/shared/config/font-assets';

const PUBLIC_DIR = join(process.cwd(), 'public');
const globalCss = readFileSync(join(process.cwd(), 'src/shared/styles/fonts.css'), 'utf8');
const japaneseCss = readFileSync(join(PUBLIC_DIR, JAPANESE_FONT_STYLESHEET_HREF), 'utf8');

/**
 * CSS에서 조각 규칙을 읽어 패밀리, 주소, 담당 글자를 반환합니다.
 *
 * @param css - `build:fonts`가 만든 CSS 문자열입니다.
 * @returns 조각 규칙 목록입니다.
 */
const parseSlices = (css: string) =>
  [
    ...css.matchAll(
      /font-family: '([^']+)';[^}]*?src: url\('([^']+)'\)[^}]*?unicode-range: ([^;]+);/g,
    ),
  ].map(([, family, href, unicodeRange]) => ({
    codes: unicodeRange.split(', ').flatMap(token => {
      const [from, to = from] = token.slice(2).split('-');
      const start = parseInt(from, 16);

      return Array.from({ length: parseInt(to, 16) - start + 1 }, (_, index) => start + index);
    }),
    family,
    href,
  }));

const globalSlices = parseSlices(globalCss);
const japaneseSlices = parseSlices(japaneseCss);
const slices = [...globalSlices, ...japaneseSlices];

describe('글꼴 조각', () => {
  it('CSS가 가리키는 조각과 public/fonts의 조각 파일은 정확히 일치해야 한다', () => {
    const files = readdirSync(join(PUBLIC_DIR, 'fonts'))
      .filter(file => file.endsWith('.woff2'))
      .map(file => `/fonts/${file}`);

    expect(slices.map(({ href }) => href).sort()).toEqual(files.sort());
  });

  it('같은 패밀리 안에서 한 글자는 한 조각에만 들어 있어야 한다', () => {
    const seen = new Set<string>();
    const duplicated = slices.flatMap(({ codes, family }) =>
      codes.filter(code => {
        const key = `${family}:${code}`;
        if (seen.has(key)) return true;

        seen.add(key);

        return false;
      }),
    );

    expect(duplicated).toEqual([]);
  });

  it('한국어 본문 패밀리는 완성형 한글 11,172자를 빠짐없이 담아야 한다', () => {
    const codes = new Set(
      globalSlices.filter(({ family }) => family === 'Chaen Sans').flatMap(slice => slice.codes),
    );
    const missing = Array.from({ length: 11_172 }, (_, index) => 0xac00 + index).filter(
      code => !codes.has(code),
    );

    expect(missing).toEqual([]);
  });

  it('합자가 조각 경계에서 끊기지 않도록 라틴 문자와 화살표는 한 조각에 있어야 한다', () => {
    const latinSlice = globalSlices.find(({ href }) => href === getFontPreloadHrefs('en')[0]);

    for (const character of 'Az09-<>=()é→') {
      expect(latinSlice?.codes).toContain(character.codePointAt(0));
    }
  });
});

describe('getFontPreloadHrefs', () => {
  it.each(locales)(
    '%s 화면이 미리 받는 조각은 실제 파일이면서 CSS에도 등록되어 있어야 한다',
    locale => {
      for (const href of getFontPreloadHrefs(locale)) {
        expect(existsSync(join(PUBLIC_DIR, href))).toBe(true);
        expect(slices.map(slice => slice.href)).toContain(href);
      }
    },
  );

  it('영어와 프랑스어 화면은 한글이나 일본어 조각을 미리 받지 않아야 한다', () => {
    expect(getFontPreloadHrefs('en')).toHaveLength(1);
    expect(getFontPreloadHrefs('fr')).toEqual(getFontPreloadHrefs('en'));
  });
});
