import type { AppLocale } from '@/i18n/routing';

/** 카메라 앞 책과 터치할 링크가 같은 위치를 쓰도록 한 쪽과 표지의 크기를 공유합니다. */
export const NOTEBOOK = {
  singleAspect: 0.7,
  pageWidth: 1.32,
  pageHeight: 1.825,
  coverWidth: 2.79,
  coverHeight: 1.94,
  widthRatio: 0.956,
  heightRatio: 0.714,
  liftRatio: 0.014,
  linkRatio: 0.87,
} as const;

/** 화면 세로 길이에 대한 책의 한 단위 길이입니다. */
export const notebookScale = (aspect: number) =>
  Math.min(
    (NOTEBOOK.widthRatio * aspect * (aspect <= NOTEBOOK.singleAspect ? 2 : 1)) /
      NOTEBOOK.coverWidth,
    NOTEBOOK.heightRatio / NOTEBOOK.coverHeight,
  );

/** 한 쪽에 그려질 글 한 개입니다. 링크가 없는 글의 버튼은 인쇄하지 않습니다. */
export type NotebookEntry = {
  title: string;
  summary: string;
  date: string | null;
  thumbnail: string | null;
  linkLabel: string | null;
  href: string | null;
};

/** 왼쪽과 오른쪽을 묶어 한 번에 넘깁니다. 홀수 개일 때 마지막 오른쪽은 비워 둡니다. */
export type NotebookPage = {
  locale: AppLocale;
  index: number;
  left: NotebookEntry;
  right: NotebookEntry | null;
};

/** 손을 뗄 때 수평 이동이 충분히 길면 다음 장(1) 또는 이전 장(-1)으로 이동합니다. */
export const turnDirection = (dx: number, dy: number) =>
  Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.25) ? (dx < 0 ? 1 : -1) : 0;

/**
 * 펼침면 오른쪽에서 왼쪽으로 넘기는 종이를 호 길이 1인 원호로 휩니다.
 * u는 책등에서의 거리이고, t는 넘김 진행률입니다. 양면에 같은 곡선을 씁니다.
 */
export const paperEdge = (u: number, t: number): [number, number] => {
  if (!u) return [0, 0];
  if (t <= 0) return [u, 0];
  if (t >= 1) return [-u, 0];
  const tilt = t * Math.PI;
  const bend = 0.6 * Math.sin(tilt);
  const span = Math.sin(bend * u) / bend;
  const angle = tilt + bend * (1 - u);
  return [span * Math.cos(angle), span * Math.sin(angle)];
};

const japanese =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
const characters =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/** 악센트, 이모지처럼 여러 코드 포인트가 함께 보이는 글자를 하나로 셉니다. */
const letters = (word: string) =>
  characters ? Array.from(characters.segment(word), part => part.segment) : Array.from(word);

/** 띄어쓰기는 다음 단어에 붙여 보존하고 일본어는 공백이 없는 곳에서도 줄을 나눕니다. */
const breakUnits = (text: string) => {
  const units: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const parts =
      japanese && /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(word)
        ? Array.from(japanese.segment(word), part => part.segment)
        : [word];
    for (const [index, part] of parts.entries()) {
      const token = (index === 0 && units.length ? ' ' : '') + part;
      if (
        units.length &&
        (/^[、。，．！？：；）」』】・ー·»!?;:)]/.test(part) ||
          /[（「『【(«]$/.test(units[units.length - 1]))
      )
        units[units.length - 1] += token;
      else units.push(token);
    }
  }
  return units;
};

/** 한 줄보다 긴 단어에만 글자 단위로 끊을 자리를 만듭니다. */
const splitWide = (word: string, width: number, measure: (text: string) => number) => {
  if (measure(word.trimStart()) <= width) return [word];
  const chunks: string[] = [];
  let chunk = '';
  for (const char of letters(word.trimStart())) {
    if (chunk && measure(chunk + char) > width) {
      chunks.push(chunk);
      chunk = '';
    }
    chunk += char;
  }
  if (word.startsWith(' ') && chunks.length) chunks[0] = ' ' + chunks[0];
  return [...chunks, chunk];
};

/**
 * 캔버스에는 CSS text-wrap이 적용되지 않아 실제 글꼴로 줄을 잽니다.
 * 각 단어까지 가장 적은 줄 수를 우선하고, 같은 줄 수라면 남은 폭의 제곱합이 작은 배치를 고릅니다.
 * 다음 줄이 종이를 넘어서면 남은 단어를 재지 않고 마지막 줄에만 말줄임표를 넣습니다.
 */
export const notebookLines = (
  text: string,
  width: number,
  measure: (text: string) => number,
  limit: number,
) => {
  if (!text.trim() || limit <= 0) return [];
  const units: string[] = [];
  const best = [{ lines: [] as string[], cost: 0 }];
  for (const word of breakUnits(text)) {
    for (const unit of splitWide(word, width, measure)) {
      let line = unit;
      let choice: (typeof best)[number] | undefined;
      for (let i = units.length; i >= 0; i--) {
        const value = line.trimStart();
        const gap = width - measure(value);
        if (gap < 0 && i !== units.length) break;
        const { lines, cost } = best[i];
        const total = cost + gap * gap;
        if (
          lines.length < limit &&
          (!choice ||
            lines.length + 1 < choice.lines.length ||
            (lines.length + 1 === choice.lines.length && total < choice.cost))
        )
          choice = { lines: [...lines, value], cost: total };
        if (i) line = units[i - 1] + line;
      }
      if (!choice) {
        const visible = best[units.length].lines;
        const tail = letters(visible.pop() ?? '');
        while (tail.length && measure(tail.join('') + '…') > width) tail.pop();
        return [...visible, tail.join('').replace(/[\s—·、，]+$/u, '') + '…'];
      }
      best.push(choice);
      units.push(unit);
    }
  }
  return best[units.length].lines;
};
