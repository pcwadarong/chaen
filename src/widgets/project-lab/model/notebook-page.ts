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

/** 책장 실제 글꼴 폭에 맞춰 단어를 배치합니다. 한 줄보다 긴 단어만 글자 단위로 나눕니다. */
export const notebookLines = (
  text: string,
  width: number,
  measure: (text: string) => number,
  limit: number,
) => {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    const joined = line ? line + ' ' + word : word;
    if (measure(joined) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    if (lines.length >= limit) break;
    for (const char of word) {
      if (line && measure(line + char) > width) {
        lines.push(line);
        line = '';
        if (lines.length >= limit) break;
      }
      line += char;
    }
    if (lines.length >= limit) break;
  }
  if (lines.length >= limit) {
    const tail = Array.from(lines.pop() ?? '');
    while (tail.length && measure(tail.join('') + '…') > width) tail.pop();
    lines.push(tail.join('') + '…');
  } else if (line) lines.push(line);
  return lines;
};

/** 가운데 정렬한 제목의 마지막 줄이 지나치게 짧아지지 않도록 같은 줄 수 안에서 폭을 좁힙니다. */
export const notebookTitle = (text: string, width: number, measure: (text: string) => number) => {
  const lines = notebookLines(text, width, measure, 3);
  if (lines.length < 2 || lines.at(-1)?.endsWith('…')) return lines;

  const average = measure(text) / lines.length;
  const longest = Math.max(...text.split(/\s+/).map(measure));
  for (const factor of [1, 1.12, 1.24]) {
    const target = Math.max(longest, average * factor);
    if (target >= width) break;
    const balanced = notebookLines(text, target, measure, lines.length + 1);
    if (balanced.length === lines.length) return balanced;
  }
  return lines;
};
