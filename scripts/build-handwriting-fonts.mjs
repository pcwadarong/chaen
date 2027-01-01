// @ts-check
import { copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { create } from 'fontkit';
import subsetFont from 'subset-font';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = resolve(ROOT, 'assets-src/fonts');
const OUT_DIR = resolve(ROOT, 'public/typography');

/** 글꼴 파일의 버전이다. 1년간 immutable로 캐시되므로 내용이 바뀌면 올린다. */
const VERSION = 'v1';

/**
 * 글꼴 목록(CSS)의 버전이다. 글꼴이 그대로여도 목록이 바뀌면 올리고
 * `src/entities/guestbook/lib/load-handwriting.ts`의 `STYLESHEET_HREF`도 같이 올린다.
 */
const STYLESHEET_VERSION = 'v2';

/**
 * 코드포인트를 `unicode-range` 값으로 줄인다.
 * @param {number[]} codes - 오름차순 코드포인트
 */
const toUnicodeRange = codes => {
  /** @type {[number, number][]} */
  const ranges = [];
  for (const code of codes) {
    const last = ranges.at(-1);
    if (last && code === last[1] + 1) last[1] = code;
    else ranges.push([code, code]);
  }

  return ranges
    .map(([from, to]) => `U+${from.toString(16)}${from === to ? '' : `-${to.toString(16)}`}`)
    .join(', ');
};

/**
 * 원본 글꼴을 읽고 담긴 글자를 구한다.
 * @param {string} file - `assets-src/fonts` 아래 파일명
 */
const readFont = file => {
  const buffer = readFileSync(resolve(SRC_DIR, file));
  const font = /** @type {import('fontkit').Font} */ (create(buffer));

  return { buffer, codes: new Set(font.characterSet) };
};

/**
 * 글자를 덜어 낸 파일을 만들고, 그 파일을 가리키는 `@font-face`를 돌려준다.
 * @param {{ buffer: Buffer, codes: number[], family: string, name: string }} slice
 */
const emit = async ({ buffer, codes, family, name }) => {
  const file = `${name}.${VERSION}.woff2`;
  const output = await subsetFont(buffer, String.fromCodePoint(...codes), {
    targetFormat: 'woff2',
  });
  writeFileSync(resolve(OUT_DIR, file), output);

  return {
    css: `@font-face {
  font-family: '${family}';
  font-display: swap;
  src: url('/typography/${file}') format('woff2');
  unicode-range: ${toUnicodeRange(codes)};
}`,
    size: output.length,
  };
};

const run = async () => {
  for (const file of readdirSync(OUT_DIR))
    if (/^hand[-.].*\.(woff2|css)$/.test(file)) rmSync(resolve(OUT_DIR, file));

  const french = readFont('ShadowsIntoLightTwo-Regular.ttf');
  const japanese = readFont('ZenKurenaido-Regular.ttf');
  // 모든 한글이 213KB 한 파일에 들어 있어 나누지 않는다. 배포처의 파일을 고치지 않고 그대로 쓴다.
  const koreanFile = `hand-ko.${VERSION}.woff2`;
  copyFileSync(resolve(SRC_DIR, 'HakgyoansimChilpanjiugae-L.woff2'), resolve(OUT_DIR, koreanFile));
  const slices = [
    await emit({
      ...french,
      codes: [...french.codes].sort((a, b) => a - b),
      family: 'Chaen Hand FR',
      name: 'hand-fr',
    }),
  ];

  // 기본 일본어 글꼴과 같은 묶음으로 나눠, 쪽지에 나온 글자가 든 조각만 받게 한다.
  const groups = [
    ...readFileSync(resolve(SRC_DIR, 'pretendard-jp-unicode-ranges.css'), 'utf8').matchAll(
      /unicode-range:\s*([^;]+);/g,
    ),
  ]
    .map(([, value]) =>
      value.split(',').flatMap(token => {
        const [from, to = from] = token.trim().slice(2).split('-');
        const start = parseInt(from, 16);

        return Array.from({ length: parseInt(to, 16) - start + 1 }, (_, index) => start + index);
      }),
    )
    .reverse();
  for (const [index, group] of [...groups, [...japanese.codes]].entries()) {
    const codes = [...new Set(group)]
      .filter(code => japanese.codes.delete(code))
      .sort((a, b) => a - b);
    if (codes.length > 0)
      slices.push(
        await emit({
          buffer: japanese.buffer,
          codes,
          family: 'Chaen Hand JA',
          name: `hand-ja-${index}`,
        }),
      );
  }

  writeFileSync(
    resolve(OUT_DIR, `hand.${STYLESHEET_VERSION}.css`),
    `/* pnpm run build:handwriting 으로 만든 파일입니다. 직접 고치지 마세요. */

@font-face {
  font-family: 'Chaen Hand KO';
  font-display: swap;
  src: url('/typography/${koreanFile}') format('woff2');
}

${slices.map(({ css }) => css).join('\n\n')}
`,
  );
  const total = slices.reduce((sum, { size }) => sum + size, 0);
  console.log(`${slices.length}개, 합계 ${(total / 1024).toFixed(0)}KB`);
};

await run();
