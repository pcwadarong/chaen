// @ts-check
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { create } from 'fontkit';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC_DIR = resolve(ROOT, 'assets-src/fonts');
const OUT_DIR = resolve(ROOT, 'public/fonts');
const FONT_CSS_PATH = resolve(ROOT, 'src/shared/styles/fonts.css');

/**
 * 조각 파일은 1년간 immutable로 캐시된다(`next.config.ts`).
 * 조각 내용이 바뀌면 반드시 올리고 `src/shared/config/font-assets.ts`도 같이 올린다.
 */
const FONT_VERSION = 'v1';

/**
 * 브라우저가 기본으로 켜는 기능과 사이트가 쓰는 `tabular-nums`(tnum)만 남긴다.
 * 전부 남기면 글자 하나에 딸린 대체 모양까지 따라와 조각이 커진다.
 */
const LAYOUT_FEATURES = [
  'calt',
  'ccmp',
  'clig',
  'curs',
  'dnom',
  'frac',
  'kern',
  'liga',
  'locl',
  'mark',
  'mkmk',
  'numr',
  'rclt',
  'rlig',
  'tnum',
];

/**
 * macOS의 1배 화면 자동 힌팅은 글리프 이름으로 라틴 글자를 찾아 높이 기준을 잡는다.
 * 이름(post 2.0)이나 이 두 글자가 조각에 없으면 윤곽이 같아도 다르게 번져 보인다.
 * 파일에만 넣고 `unicode-range`에는 넣지 않아, 실제 X와 o는 라틴 조각이 그린다.
 */
const HINTING_REFERENCE = 'Xo';

/** 미리 받는 한글 조각에 넣을, 자주 쓰는 묶음 수. 공식 범위는 뒤쪽 묶음일수록 자주 쓰인다. */
const HANGUL_CORE_GROUPS = 4;

/** 코드 글꼴 한글은 코드 주석에만 나오므로 묶음을 크게 잡는다. */
const MONO_HANGUL_GROUPS_PER_SLICE = 6;

/** 어느 묶음에도 들지 않은 글자(확장 라틴, 기호 등)를 담을 조각의 글자 수. */
const REMAINDER_SLICE_SIZE = 500;

/**
 * 시작과 끝을 포함하는 코드포인트 배열을 만든다.
 * @param {number} from - 시작 코드포인트
 * @param {number} to - 끝 코드포인트
 * @returns {number[]} 코드포인트 목록
 */
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/**
 * 합자(`->`)와 자간은 한 조각 안에서만 이어지므로, 라틴과 화살표는 쪼개지 않고 함께 둔다.
 */
const LATIN = [
  ...range(0x20, 0x7e),
  ...range(0xa0, 0xff),
  0x152,
  0x153,
  0x178,
  ...range(0x2010, 0x203f),
  0x20ac,
  0x2122,
  ...range(0x2190, 0x2199),
  0x21d2,
  0x21d4,
];

/** CJK 문장부호와 자주 쓰는 전각 부호. 한국어 글에도 나와서 가나와 떼어 둔다. */
const CJK_PUNCTUATION = [
  ...range(0x3000, 0x301f),
  0x30fb,
  0xff01,
  0xff08,
  0xff09,
  0xff0c,
  0xff0e,
  0xff1a,
  0xff1b,
  0xff1f,
  0xff5e,
];

const KANA = range(0x3041, 0x30ff);

/** 전각 영문과 반각 가나 등 드물게 쓰는 글자. */
const FULLWIDTH = [...range(0x31f0, 0x31ff), ...range(0xff00, 0xffef)];

const HANGUL_JAMO = [...range(0x1100, 0x11ff), ...range(0x3130, 0x318f)];

/** 코드에 자주 나오는 괘선과 도형. */
const MONO_SYMBOLS = [...range(0x2500, 0x259f), ...range(0x25a0, 0x25ff)];

/** @param {number} code @returns {boolean} 완성형 한글이면 true */
const isHangul = code => code >= 0xac00 && code <= 0xd7a3;

/**
 * 원본 글꼴을 읽는다.
 * @param {string} file - `assets-src/fonts` 아래 파일명
 */
const readFont = file => {
  const buffer = readFileSync(resolve(SRC_DIR, file));

  return { buffer, font: /** @type {import('fontkit').Font} */ (create(buffer)) };
};

/**
 * 공식 배포 CSS의 `unicode-range`를 묶음 배열로 읽는다.
 * @param {string} file - `assets-src/fonts` 아래 CSS 파일명
 * @returns {number[][]} 묶음별 코드포인트
 */
const readUnicodeGroups = file =>
  [...readFileSync(resolve(SRC_DIR, file), 'utf8').matchAll(/unicode-range:\s*([^;]+);/g)].map(
    ([, value]) =>
      value.split(',').flatMap(token => {
        const [from, to = from] = token.trim().slice(2).split('-');

        return range(parseInt(from, 16), parseInt(to, 16));
      }),
  );

/**
 * 번역 파일에 쓰인 글자를 모은다. 메뉴와 버튼은 첫 화면에 나오므로 미리 받는 조각에 넣는다.
 * @param {string} locale - 메시지 파일의 언어
 * @returns {number[]} 코드포인트 목록
 */
const readMessageCodes = locale =>
  [...new Set(readFileSync(resolve(ROOT, `messages/${locale}.json`), 'utf8'))].map(
    character => /** @type {number} */ (character.codePointAt(0)),
  );

/**
 * 앞 조각이 가져간 글자를 빼 가며 겹치지 않는 조각 목록을 만든다.
 * 남은 글자도 조각으로 만들어 원본의 모든 글자가 어딘가에는 들어가게 한다.
 * @param {number[]} characterSet - 글꼴이 담당할 전체 글자
 * @param {{ codes: number[], name: string }[]} requests - 우선순위 순서의 조각 요청
 * @returns {{ codes: number[], name: string }[]} 비어 있지 않은 조각 목록
 */
const partition = (characterSet, requests) => {
  const remaining = new Set(characterSet);
  const slices = [];

  for (const { codes, name } of requests) {
    const taken = [...new Set(codes)].filter(code => remaining.delete(code));

    if (taken.length) slices.push({ codes: taken.sort((a, b) => a - b), name });
  }

  const rest = [...remaining].sort((a, b) => a - b);

  const restSliceCount = Math.ceil(rest.length / REMAINDER_SLICE_SIZE);

  for (let index = 0; index < restSliceCount; index += 1) {
    const size = Math.ceil(rest.length / restSliceCount);

    slices.push({
      codes: rest.slice(index * size, (index + 1) * size),
      name: `rest-${index}`,
    });
  }

  return slices;
};

/**
 * 코드포인트 목록을 `U+AC00-AC0F` 형태로 줄인다.
 * @param {number[]} codes - 오름차순 코드포인트
 * @returns {string} `unicode-range` 값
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
 * 조각 파일을 만들고 그 조각을 가리키는 `@font-face` 규칙을 반환한다.
 * @param {{ buffer: Buffer, family: string, prefix: string, slices: { codes: number[], name: string }[], weight: string }} params
 * @returns {Promise<string>} CSS 문자열
 */
const emitSlices = async ({ buffer, family, prefix, slices, weight }) => {
  const rules = [];
  let total = 0;

  for (const { codes, name } of slices) {
    const file = `${prefix}-${name}.${FONT_VERSION}.woff2`;
    const output = await subsetFont(buffer, HINTING_REFERENCE + String.fromCodePoint(...codes), {
      glyphNames: true,
      keepFeatures: LAYOUT_FEATURES,
      targetFormat: 'woff2',
    });

    writeFileSync(resolve(OUT_DIR, file), output);
    total += output.length;
    rules.push(`@font-face {
  font-family: '${family}';
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url('/fonts/${file}') format('woff2');
  unicode-range: ${toUnicodeRange(codes)};
}`);
    console.log(`${file}\t${codes.length}자\t${(output.length / 1024).toFixed(1)}KB`);
  }

  console.log(`${family}: ${slices.length}개, 합계 ${(total / 1024).toFixed(0)}KB\n`);

  return rules.join('\n\n');
};

/**
 * 두 글꼴에서 모양이나 폭이 다른 공통 글자를 찾는다.
 * 일본어 글꼴은 한국어 글꼴에 글자를 더한 것이라 거의 전부 같고, 괄호류만 다르다.
 * @param {import('fontkit').Font} base - 한국어 글꼴
 * @param {import('fontkit').Font} other - 일본어 글꼴
 * @returns {number[]} 모양이나 폭이 다른 코드포인트
 */
const findDifferentGlyphs = (base, other) => {
  const otherCodes = new Set(other.characterSet);

  return base.characterSet.filter(code => {
    if (!otherCodes.has(code)) return false;

    const baseGlyph = base.glyphForCodePoint(code);
    const otherGlyph = other.glyphForCodePoint(code);

    return (
      baseGlyph.advanceWidth !== otherGlyph.advanceWidth ||
      baseGlyph.path.toSVG() !== otherGlyph.path.toSVG()
    );
  });
};

const GENERATED_NOTICE = `/* pnpm run build:fonts 로 만든 파일입니다. 직접 고치지 마세요. */`;

/**
 * 대체 글꼴 폭과 높이 보정값. `next/font/local`이 원본 글꼴에서 계산하던 값을 그대로 옮겼다.
 */
const BASE_RULES = `:root {
  --font-pretendard: 'Chaen Sans', 'Chaen Sans Fallback';
  --font-pretendard-jp: 'Chaen Sans JP';
  --font-d2coding: 'Chaen Mono', 'Chaen Mono Fallback';
}

@font-face {
  font-family: 'Chaen Sans Fallback';
  src: local('Arial');
  ascent-override: 93.76%;
  descent-override: 23.75%;
  line-gap-override: 0%;
  size-adjust: 101.55%;
}

@font-face {
  font-family: 'Chaen Mono Fallback';
  src: local('Arial');
  ascent-override: 85%;
  descent-override: 23%;
  line-gap-override: 8%;
  size-adjust: 100%;
}`;

const run = async () => {
  const sans = readFont('PretendardVariable.woff2');
  const sansJp = readFont('PretendardJPVariable.woff2');
  const mono = readFont('D2codingLigatureSubset.woff2');

  const koGroups = readUnicodeGroups('pretendard-unicode-ranges.css').reverse();
  const jpGroups = readUnicodeGroups('pretendard-jp-unicode-ranges.css').reverse();

  mkdirSync(OUT_DIR, { recursive: true });
  for (const file of readdirSync(OUT_DIR)) rmSync(resolve(OUT_DIR, file));

  const sansCss = await emitSlices({
    buffer: sans.buffer,
    family: 'Chaen Sans',
    prefix: 'sans',
    slices: partition(sans.font.characterSet, [
      { codes: LATIN, name: 'latin' },
      {
        codes: [
          ...readMessageCodes('ko').filter(isHangul),
          ...koGroups.slice(0, HANGUL_CORE_GROUPS).flat().filter(isHangul),
        ],
        name: 'ko-core',
      },
      { codes: CJK_PUNCTUATION, name: 'cjk-punctuation' },
      { codes: KANA, name: 'kana' },
      ...koGroups.map((codes, index) => ({ codes, name: `ko-${index}` })),
      { codes: HANGUL_JAMO, name: 'ko-jamo' },
      { codes: FULLWIDTH, name: 'fullwidth' },
    ]),
    weight: '45 920',
  });

  const sansCodes = new Set(sans.font.characterSet);
  const jpOnly = sansJp.font.characterSet.filter(code => !sansCodes.has(code));
  const different = findDifferentGlyphs(sans.font, sansJp.font);

  console.log(`일본어 글꼴에만 있는 글자 ${jpOnly.length}, 모양이 다른 글자 ${different.length}\n`);

  // 가나와 부호는 두 글꼴이 같지만, 다른 괄호와 자간이 이어지도록 일본어 조각에 함께 둔다.
  const jpCodes = [...new Set([...jpOnly, ...different, ...CJK_PUNCTUATION, ...KANA])].filter(
    code => sansJp.font.hasGlyphForCodePoint(code),
  );
  const jpMessageCodes = readMessageCodes('ja').filter(code => !LATIN.includes(code));
  const sansJpCss = await emitSlices({
    buffer: sansJp.buffer,
    family: 'Chaen Sans JP',
    prefix: 'sans-jp',
    slices: partition(jpCodes, [
      { codes: [...CJK_PUNCTUATION, ...KANA, ...jpMessageCodes], name: 'core' },
      ...jpGroups.map((codes, index) => ({ codes, name: `${index}` })),
    ]),
    weight: '45 920',
  });

  const monoHangul = [];
  for (let start = 0; start < koGroups.length; start += MONO_HANGUL_GROUPS_PER_SLICE) {
    monoHangul.push({
      codes: koGroups.slice(start, start + MONO_HANGUL_GROUPS_PER_SLICE).flat(),
      name: `ko-${start / MONO_HANGUL_GROUPS_PER_SLICE}`,
    });
  }

  const monoCss = await emitSlices({
    buffer: mono.buffer,
    family: 'Chaen Mono',
    prefix: 'mono',
    slices: partition(mono.font.characterSet, [
      { codes: [...LATIN, ...MONO_SYMBOLS], name: 'latin' },
      ...monoHangul,
      { codes: [...HANGUL_JAMO, ...CJK_PUNCTUATION, ...KANA, ...FULLWIDTH], name: 'cjk' },
    ]),
    weight: '400',
  });

  writeFileSync(
    FONT_CSS_PATH,
    `${GENERATED_NOTICE}\n\n${BASE_RULES}\n\n${sansCss}\n\n${monoCss}\n`,
  );
  writeFileSync(
    resolve(OUT_DIR, `sans-jp.${FONT_VERSION}.css`),
    `${GENERATED_NOTICE}\n\n${sansJpCss}\n`,
  );
};

await run();
