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
  /** 한 쪽에 적는 글 수와 첫 줄의 자리, 한 줄의 높이입니다. 자리와 높이는 종이 높이에 대한 비율입니다. */
  rows: 4,
  rowHeight: 0.205,
  titledTop: 0.135,
  plainTop: 0.085,
} as const;

/** 화면 세로 길이에 대한 책의 한 단위 길이입니다. */
export const notebookScale = (aspect: number) =>
  Math.min(
    (NOTEBOOK.widthRatio * aspect * (aspect <= NOTEBOOK.singleAspect ? 2 : 1)) /
      NOTEBOOK.coverWidth,
    NOTEBOOK.heightRatio / NOTEBOOK.coverHeight,
  );

/** 목차 한 줄입니다. 주소가 없는 글은 적기만 하고 누를 수 없습니다. */
export type NotebookEntry = {
  title: string;
  date: string | null;
  thumbnail: string | null;
  href: string | null;
};

/** 왼쪽과 오른쪽을 묶어 한 번에 넘깁니다. 글이 모자라면 남은 줄은 비워 둡니다. */
export type NotebookPage = {
  locale: AppLocale;
  index: number;
  /** 첫 장의 왼쪽 위에만 적는 제목입니다. */
  heading: string | null;
  left: NotebookEntry[];
  right: NotebookEntry[];
  /** 형광펜을 칠할 줄입니다. 왼쪽 첫 줄이 0이고 오른쪽 첫 줄이 4입니다. */
  marked: number | null;
};

/** 제목이 있는 쪽은 첫 줄을 그만큼 아래에서 시작합니다. 그림과 링크가 같은 값을 씁니다. */
export const rowsTop = (titled: boolean) => (titled ? NOTEBOOK.titledTop : NOTEBOOK.plainTop);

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
