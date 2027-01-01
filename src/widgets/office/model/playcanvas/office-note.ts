import { type AppBase, type Entity, Mesh } from 'playcanvas';

import { paperLines } from '@/entities/walker/model/paper-lines';
import { mountPaintedMesh } from '@/entities/walker/model/playcanvas/room-parts';
import { NOTE_SHEET } from '@/widgets/office/model/office';

/** 프린터가 뽑는 안내 쪽지의 글입니다. */
export type OfficeNote = { locale: string; title: string; lines: readonly string[] };

const [WIDTH, HEIGHT] = NOTE_SHEET;
const PIXELS = 1024;
const MARGIN = { side: 104, top: 136 };
/** 갓 뽑은 복사지의 색입니다. */
export const SHEET_COLOR = '#fcfbf7';
const INK = '#2b2927';
const TITLE = { size: 60, line: 76 };
const BODY = { size: 44, line: 67, gap: 38 };
const LATIN = '"Chaen Sans", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const JAPANESE = '"Chaen Sans JP", "Chaen Sans", "Hiragino Sans", "Yu Gothic", sans-serif';

/**
 * 얇은 A4 한 장입니다. 두께 없이 면 하나만 두고, 아래쪽과 오른쪽 아래 모서리를 살짝 말아 올립니다.
 *
 * @param lift 면을 앞으로 띄울 거리입니다. 인쇄면과 종이가 같은 자리에 있으면 두 면이 번갈아 비칩니다.
 * @returns 면의 정점과, 인쇄할 그림의 좌표입니다.
 */
export const noteSheet = (lift = 0) => {
  const columns = 6;
  const rows = 10;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const v = j / rows;
      const roll = Math.max(0, (v - 0.55) / 0.45);
      const corner = Math.max(0, (u + v - 1.45) / 0.55);
      const z = 0.03 * roll ** 2 + 0.06 * corner ** 2;
      // 말린 만큼 종이 끝이 안쪽으로 당겨집니다.
      positions.push((u - 0.5) * WIDTH - 0.4 * z * corner, (0.5 - v) * HEIGHT + 0.5 * z, z + lift);
      const slope = 0.13 * roll + 0.2 * corner;
      const length = Math.hypot(slope, 1);
      normals.push(0, slope / length, 1 / length);
      uvs.push(u, v);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i;
      const c = a + columns + 1;
      indices.push(a, c, a + 1, a + 1, c, c + 1);
    }

  return { indices, normals, positions, uvs };
};

/** 얇은 종이에 지는 옅은 그늘입니다. 말린 아래쪽은 밝아지다가 끝에서 살짝 어두워집니다. */
const shadeSheet = (c: CanvasRenderingContext2D) => {
  const { height, width } = c.canvas;
  c.fillStyle = SHEET_COLOR;
  c.fillRect(0, 0, width, height);
  const fall = c.createLinearGradient(0, 0, width * 0.25, height);
  fall.addColorStop(0, 'rgb(120 96 64 / 0.07)');
  fall.addColorStop(0.3, 'rgb(120 96 64 / 0)');
  fall.addColorStop(0.62, 'rgb(120 96 64 / 0.05)');
  fall.addColorStop(0.8, 'rgb(120 96 64 / 0)');
  fall.addColorStop(1, 'rgb(120 96 64 / 0.1)');
  c.fillStyle = fall;
  c.fillRect(0, 0, width, height);
  const curl = c.createLinearGradient(width * 0.72, height * 0.8, width, height);
  curl.addColorStop(0, 'rgb(120 96 64 / 0)');
  curl.addColorStop(0.45, 'rgb(120 96 64 / 0.12)');
  curl.addColorStop(0.7, 'rgb(255 255 255 / 0.5)');
  curl.addColorStop(1, 'rgb(120 96 64 / 0.06)');
  c.fillStyle = curl;
  c.fillRect(0, 0, width, height);
};

/** 편지처럼 종이 위쪽부터 왼쪽을 맞춰 인쇄합니다. */
const writeNote = (c: CanvasRenderingContext2D, { locale, title, lines }: OfficeNote) => {
  const family = locale === 'ja' ? JAPANESE : LATIN;
  const width = c.canvas.width - 2 * MARGIN.side;
  const measure = (text: string) => c.measureText(text).width;
  shadeSheet(c);
  c.textBaseline = 'middle';
  c.fillStyle = INK;
  let y = MARGIN.top;
  c.font = `700 ${TITLE.size}px ${family}`;
  for (const line of paperLines(title, width, measure, 2)) {
    c.fillText(line, MARGIN.side, y + TITLE.line / 2);
    y += TITLE.line;
  }
  c.font = `500 ${BODY.size}px ${family}`;
  for (const part of lines) {
    y += BODY.gap;
    for (const line of paperLines(part, width, measure, 4)) {
      c.fillText(line, MARGIN.side, y + BODY.line / 2);
      y += BODY.line;
    }
  }
};

/** 종이 앞면에 글을 인쇄합니다. 처음 출력할 때만 만들고, 글꼴이 늦게 도착하면 다시 찍습니다. */
export const printNote = (
  app: AppBase,
  paper: Entity,
  note: OfficeNote,
  requestRender: () => void,
) => {
  const { indices, normals, positions, uvs } = noteSheet(0.003);
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setNormals(normals);
  mesh.setUvs(0, uvs);
  mesh.setIndices(indices);
  mesh.update();
  const sheet = mountPaintedMesh(
    app,
    paper,
    'note',
    mesh,
    PIXELS,
    Math.round((PIXELS * HEIGHT) / WIDTH),
    { lit: true, opaque: true },
  );
  const draw = () => sheet.draw(c => writeNote(c, note));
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
