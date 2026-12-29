import type { AppBase, Entity } from 'playcanvas';

import { paperLines } from '@/entities/walker/model/paper-lines';
import { createDecal } from '@/entities/walker/model/playcanvas/room-parts';

/** 프린터가 뽑는 안내 쪽지의 글입니다. */
export type OfficeNote = { locale: string; title: string; lines: readonly string[] };

const PIXELS = 1024;
const MARGIN = 92;
const INK = '#4a3423';
const TITLE = { size: 62, line: 78 };
const BODY = { size: 45, line: 66, gap: 34 };
const LATIN = '"Chaen Sans", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const JAPANESE = '"Chaen Sans JP", "Chaen Sans", "Hiragino Sans", "Yu Gothic", sans-serif';

/** 글을 종이 가운데 높이에 왼쪽을 맞춰 인쇄합니다. */
const writeNote = (
  c: CanvasRenderingContext2D,
  { locale, title, lines }: OfficeNote,
  paper: string,
) => {
  const family = locale === 'ja' ? JAPANESE : LATIN;
  const width = c.canvas.width - 2 * MARGIN;
  const measure = (text: string) => c.measureText(text).width;
  const titleFont = `700 ${TITLE.size}px ${family}`;
  const bodyFont = `500 ${BODY.size}px ${family}`;
  c.font = titleFont;
  const heading = paperLines(title, width, measure, 2);
  c.font = bodyFont;
  const body = lines.map(line => paperLines(line, width, measure, 4));
  const height =
    heading.length * TITLE.line +
    body.reduce((sum, part) => sum + BODY.gap + part.length * BODY.line, 0);
  let y = (c.canvas.height - height) / 2;
  c.fillStyle = paper;
  c.beginPath();
  c.roundRect(0, 0, c.canvas.width, c.canvas.height, 20);
  c.fill();
  c.textBaseline = 'middle';
  c.fillStyle = INK;
  c.font = titleFont;
  for (const line of heading) {
    c.fillText(line, MARGIN, y + TITLE.line / 2);
    y += TITLE.line;
  }
  c.font = bodyFont;
  for (const part of body) {
    y += BODY.gap;
    for (const line of part) {
      c.fillText(line, MARGIN, y + BODY.line / 2);
      y += BODY.line;
    }
  }
};

/** 종이 앞면에 글을 인쇄합니다. 처음 출력할 때만 만들고, 글꼴이 늦게 도착하면 다시 찍습니다. */
export const printNote = (
  app: AppBase,
  paper: Entity,
  size: readonly [width: number, height: number],
  { color, front }: { color: string; front: number },
  note: OfficeNote,
  requestRender: () => void,
) => {
  const sheet = createDecal(app, paper, 'note', [0, 0, front], size[0], size[1], PIXELS, true);
  const draw = () => sheet.draw(c => writeNote(c, note, color));
  draw();
  let isGone = false;
  sheet.entity.once('destroy', () => {
    isGone = true;
  });
  const family = note.locale === 'ja' ? JAPANESE : LATIN;
  const text = note.title + note.lines.join('');
  void Promise.all(
    [700, 500].map(weight => document.fonts.load(`${weight} ${BODY.size}px ${family}`, text)),
  ).then(
    () => {
      if (isGone) return;
      draw();
      requestRender();
    },
    () => undefined,
  );
  const surface = sheet.entity.render!.meshInstances[0];
  /** 방이 어두워도 들어 올린 종이는 읽을 수 있게 종이의 밝기만 바꿉니다. */
  return (value: number) => surface.setParameter('material_emissiveIntensity', value);
};
