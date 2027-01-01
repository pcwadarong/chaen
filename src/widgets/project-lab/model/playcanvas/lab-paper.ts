import type { AppBase, Entity, StandardMaterial } from 'playcanvas';

import { paperLines } from '@/entities/walker/model/paper-lines';
import { drawHills } from '@/entities/walker/model/playcanvas/room-binder';
import { createDecal } from '@/entities/walker/model/playcanvas/room-parts';
import {
  NOTEBOOK,
  type NotebookEntry,
  type NotebookPage,
  paperEdge,
  rowsTop,
} from '@/widgets/project-lab/model/notebook-page';

const WIDTH = NOTEBOOK.pageWidth;
const HEIGHT = NOTEBOOK.pageHeight;
const STRIPS = 20;
/** 글자가 작은 목차도 고해상도 화면에서 번지지 않는 그림판 너비입니다. */
const PIXELS = 1024;
/** 목차의 자리와 글자 크기를 적을 때 쓰는 종이 크기입니다. 그림판보다 작아 그릴 때 늘립니다. */
const W = 768;
const H = (W * HEIGHT) / WIDTH;
type Pen = CanvasRenderingContext2D;

/** 공책 한 면을 책등에서 바깥으로 여러 띠로 나눠 구부립니다. 반대편에는 뒷면을 인쇄합니다. */
const makeSheet = (app: AppBase, parent: Entity, left: boolean) => {
  const sheet = createDecal(
    app,
    parent,
    left ? 'notebook-left' : 'notebook-right',
    [0, 0.286, 0],
    WIDTH,
    HEIGHT,
    PIXELS,
    true,
  );
  sheet.entity.setLocalEulerAngles(-90, 0, 0);
  const surface = sheet.entity.render!.meshInstances[0];
  const mesh = surface.mesh!;
  const ink = surface.material as StandardMaterial;
  ink.emissiveVertexColor = true;
  ink.update();
  const shades = new Float32Array((STRIPS + 1) * 8).fill(1);
  const positions = new Float32Array((STRIPS + 1) * 6);
  const uv: number[] = [],
    indices: number[] = [],
    normals: number[] = [];
  for (let i = 0; i <= STRIPS; i++) {
    const u = i / STRIPS;
    uv.push(u, 1, u, 0);
    normals.push(0, 0, 1, 0, 0, 1);
    const j = 2 * i;
    if (i) indices.push(j - 2, j, j + 1, j - 2, j + 1, j - 1);
  }
  mesh.clear(true, false);
  mesh.setUvs(0, uv);
  mesh.setIndices(indices);
  mesh.setNormals(normals);
  /** 앞뒷면은 서로 반대 방향으로 읽되 같은 책등을 기준으로 접습니다. */
  const bend = (t: number, turning = false) => {
    for (let i = 0; i <= STRIPS; i++) {
      const u = left ? 1 - i / STRIPS : i / STRIPS;
      const [x, h] = paperEdge(u, t);
      // 휘어진 안쪽이 어두워지게 해 책장을 앞뒤에서 구별합니다.
      const shade = 1 - 0.44 * Math.sin(Math.PI * t) * (0.3 + 0.7 * (1 - u));
      for (const k of [i * 8, i * 8 + 4]) shades.fill(shade, k, k + 3);
      const z = h * WIDTH + (turning ? 0.005 : 0);
      positions.set([x * WIDTH, -HEIGHT / 2, z, x * WIDTH, HEIGHT / 2, z], i * 6);
    }
    mesh.setColors(shades);
    mesh.setPositions(positions);
    mesh.update();
  };
  bend(left ? 1 : 0);
  /** 원본 종이 텍스처는 다시 그리지 않고 이 장의 발광 세기만 바꿉니다. */
  const setBrightness = (value: number) =>
    surface.setParameter('material_emissiveIntensity', value);
  return { bend, draw: sheet.draw, setBrightness };
};

// 한글 손글씨체에는 가나와 한자, 프랑스어 악센트가 없어 해당 언어는 한 면 전체에 같은 서체를 씁니다.
const french = '"Chalkboard SE", "Segoe Print", "Chaen Sans", sans-serif';
const japanese = '"Chaen Sans JP", "Chaen Sans", "Hiragino Sans", "Yu Gothic", sans-serif';
const handwritten = {
  heading: '57px "Chaen Hand KO", sans-serif',
  title: '44px "Chaen Hand KO", sans-serif',
  line: 52,
  /** 글자 사이입니다. 한글 손글씨체는 글자마다 옆이 넉넉해 조금 당겨 적습니다. */
  spacing: '-1.6px',
};
const styles = {
  ko: handwritten,
  en: { ...handwritten, title: '40px "Chaen Hand KO", sans-serif', line: 47 },
  ja: {
    heading: '600 50px ' + japanese,
    title: '500 33px ' + japanese,
    line: 45,
    spacing: '0px',
  },
  fr: { heading: '500 54px ' + french, title: '500 34px ' + french, line: 45, spacing: '0px' },
};
type PaperStyle = typeof handwritten;
const DATE = '500 25px "Chaen Sans", sans-serif';

let handwriting: Promise<void> | undefined;
let fontReady = false;

/** 책상에 놓인 동안에는 폰트를 요청하지 않습니다. 내려받지 못한 경우에도 기본 글꼴로 읽을 수 있습니다. */
const loadHandwriting = () => {
  handwriting ??= new FontFace(
    'Chaen Hand KO',
    "url('/typography/hand-ko.v1.woff2') format('woff2')",
  )
    .load()
    .then(face => {
      document.fonts.add(face);
      fontReady = true;
    })
    .catch(() => undefined);
  return handwriting;
};

/** 책등에 살짝 생기는 그림자만 남긴 미색 종이입니다. */
const paper = (c: Pen, left: boolean) => {
  const { width: w, height: h } = c.canvas;
  const grad = c.createLinearGradient(left ? w : 0, 0, left ? 0 : w, 0);
  grad.addColorStop(0, '#d4bf9f');
  grad.addColorStop(0.035, '#f5e9d2');
  grad.addColorStop(0.115, '#fff9eb');
  grad.addColorStop(1, '#fff6e5');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
};

/** 책상에서는 실제 글과 썸네일을 내려받지 않고 종이 한 면을 단위로 사진과 글줄을 그립니다. */
const deskPreview = (c: Pen, left: boolean) => {
  c.save();
  c.scale(c.canvas.width, c.canvas.height);
  if (left) {
    c.save();
    c.translate(0.465, 0.31);
    c.scale(0.68, -0.4);
    c.fillStyle = '#f3ce90';
    c.fillRect(-0.55, -0.56, 1.1, 1.12);
    c.fillStyle = '#76c9e5';
    c.fillRect(-0.5, -0.5, 1, 1);
    drawHills((color, _, points) => {
      c.fillStyle = color;
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.fill();
    });
    c.fillStyle = '#e9a440';
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        c.beginPath();
        c.moveTo(x * 0.55, y * 0.56);
        c.lineTo(x * 0.39, y * 0.56);
        c.lineTo(x * 0.55, y * 0.37);
        c.fill();
      }
    c.restore();
    c.fillStyle = '#bc885b';
    for (const [i, width] of [0.72, 0.66, 0.48].entries())
      c.fillRect(0.11, 0.63 + i * 0.095, width, 0.026);
  } else {
    c.fillStyle = '#e9a440';
    c.fillRect(0.68, 0, 0.19, 0.075);
    for (const top of [0.14, 0.56]) {
      c.fillStyle = '#994f32';
      c.fillRect(0.16, top, 0.38, 0.046);
      c.fillStyle = '#bc885b';
      for (const [i, width] of [0.7, 0.64, 0.72, 0.45].entries())
        c.fillRect(0.16, top + 0.096 + i * 0.07, width, 0.026);
    }
  }
  c.restore();
};

/** 줄마다 사진을 붙인 각도와 테이프 색입니다. 반듯하면 표처럼 보여 조금씩 틀어 놓습니다. */
const TILTS = [-3, 2.2, -1.6, 3, 2.4, -2.6, 1.8, -2].map(degree => (degree * Math.PI) / 180);
const TAPES = ['#deb46eaa', '#98ae8daa', '#d99a86aa', '#8fb0c4aa'];
const PHOTO = { width: 184, height: 126, border: 9, foot: 22 };

/** 손으로 그린 네 갈래 별입니다. */
const star = (c: Pen, x: number, y: number, size: number, color: string, turn = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(0, -size);
  for (let i = 1; i <= 4; i++) {
    const angle = (i * Math.PI) / 2;
    const middle = angle - Math.PI / 4;
    c.quadraticCurveTo(
      Math.sin(middle) * size * 0.2,
      -Math.cos(middle) * size * 0.2,
      Math.sin(angle) * size,
      -Math.cos(angle) * size,
    );
  }
  c.stroke();
  c.restore();
};

/** 썸네일이 없는 글의 사진 자리에 넣는 그림입니다. 달, 고리 행성, 별자리, 새싹을 돌려 씁니다. */
const sketch = (c: Pen, slot: number) => {
  const { width: w, height: h } = PHOTO;
  const kind = slot % 4;
  c.fillStyle = ['#dfe6ea', '#f3dfc6', '#d8dfd0', '#f2e6bd'][kind];
  c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = c.fillStyle = '#6d5644';
  c.lineWidth = 3.5;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  if (kind === 0) {
    c.arc(-8, 0, 34, 0.75, 5.1);
    c.quadraticCurveTo(-22, 6, 17, 23);
    c.stroke();
    star(c, 38, -22, 11, '#6d5644');
    star(c, 50, 20, 7, '#6d5644');
  } else if (kind === 1) {
    c.arc(0, 0, 27, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.ellipse(0, 0, 52, 13, -0.35, -0.55, Math.PI + 0.55);
    c.stroke();
    star(c, -56, -34, 9, '#6d5644');
  } else if (kind === 2) {
    const points = [
      [-62, -26],
      [-38, -24],
      [-18, -10],
      [4, 0],
      [12, 30],
      [46, 28],
      [54, -4],
    ];
    for (const [x, y] of points) c.lineTo(x, y);
    c.lineTo(4, 0);
    c.lineWidth = 2;
    c.stroke();
    for (const [x, y] of points) {
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    c.moveTo(0, 40);
    c.quadraticCurveTo(-5, 14, 0, -8);
    c.quadraticCurveTo(-42, -4, -44, -36);
    c.quadraticCurveTo(-8, -38, 0, -8);
    c.quadraticCurveTo(4, -34, 40, -32);
    c.quadraticCurveTo(38, -2, 0, -8);
    c.moveTo(-34, 41);
    c.lineTo(34, 41);
    c.stroke();
  }
};

/** 인화지에 사진을 채우고 위쪽을 종이테이프로 붙입니다. 받는 중에는 빈 인화지만 보입니다. */
const photograph = (c: Pen, slot: number, picture: Picture | null) => {
  const { width: w, height: h, border, foot } = PHOTO;
  c.save();
  c.rotate(TILTS[slot]);
  c.save();
  c.shadowBlur = 14;
  c.shadowOffsetY = 5;
  c.shadowColor = '#6f513845';
  c.fillStyle = '#fffefb';
  c.fillRect(-w / 2 - border, -h / 2 - border, w + border * 2, h + border + foot);
  c.restore();
  if (picture instanceof HTMLImageElement) {
    const { naturalWidth, naturalHeight } = picture;
    const scale = Math.max(w / naturalWidth, h / naturalHeight);
    const [sw, sh] = [w / scale, h / scale];
    c.drawImage(
      picture,
      (naturalWidth - sw) / 2,
      (naturalHeight - sh) / 2,
      sw,
      sh,
      -w / 2,
      -h / 2,
      w,
      h,
    );
  } else if (picture === 'loading') {
    c.fillStyle = '#efe6d6';
    c.fillRect(-w / 2, -h / 2, w, h);
  } else {
    c.save();
    sketch(c, slot);
    c.restore();
  }
  c.translate(0, -h / 2 - border);
  c.rotate(-2 * TILTS[slot]);
  c.fillStyle = TAPES[slot % TAPES.length];
  c.fillRect(-38, -13, 76, 26);
  c.restore();
};

/** 첫 장에만 적는 제목입니다. 글자 너비만큼 물결 밑줄을 긋습니다. */
const writeHeading = (c: Pen, heading: string, { heading: font, spacing }: PaperStyle) => {
  c.save();
  c.translate(61, 76);
  c.font = font;
  c.letterSpacing = spacing;
  c.textBaseline = 'middle';
  c.fillStyle = c.strokeStyle = '#36291f';
  c.lineWidth = 1.2;
  c.fillText(heading, 0, 0, 520);
  c.strokeText(heading, 0, 0, 520);
  const width = Math.min(520, c.measureText(heading).width) + 60;
  c.strokeStyle = '#e0a63c';
  c.lineWidth = 4.5;
  c.lineCap = 'round';
  c.beginPath();
  for (let x = 0; x <= width; x += 4) c.lineTo(x, 46 + 4 * Math.sin(x / 19));
  c.stroke();
  c.restore();
};

/** 목차 한 줄을 적습니다. 짝수 번째 줄은 들여 쓰고, 고른 줄은 글자 아래에 형광펜을 칠합니다. */
const writeEntry = (
  c: Pen,
  entry: NotebookEntry,
  slot: number,
  style: PaperStyle,
  picture: Picture | null,
  marked: boolean,
) => {
  const right = slot >= NOTEBOOK.rows;
  // 가운데 접힌 쪽의 여백을 바깥쪽보다 넓게 둡니다.
  const start = (right ? 84 : 61) + (slot % 2 ? 37 : 0);
  const photoWidth = PHOTO.width + PHOTO.border * 2;
  c.save();
  c.translate(start + photoWidth / 2, -4);
  photograph(c, slot, picture);
  c.restore();
  const x = start + photoWidth + 32;
  c.font = style.title;
  // Safari 18.4보다 오래된 브라우저에서는 무시되고 원래 간격으로 적힙니다.
  c.letterSpacing = style.spacing;
  const lines = paperLines(
    entry.title,
    W - (right ? 56 : 78) - x,
    line => c.measureText(line).width,
    3,
  );
  let y = -(lines.length * style.line + (entry.date ? 34 : 0)) / 2;
  c.textBaseline = 'middle';
  c.lineWidth = 0.9;
  for (const line of lines) {
    if (marked) {
      c.fillStyle = '#f6d68a';
      c.fillRect(x - 4, y + style.line * 0.54, c.measureText(line).width + 8, style.line * 0.36);
    }
    c.fillStyle = c.strokeStyle = '#36291f';
    c.fillText(line, x, y + style.line / 2);
    c.strokeText(line, x, y + style.line / 2);
    y += style.line;
  }
  c.letterSpacing = '0px';
  if (!entry.date) return;
  c.font = DATE;
  c.fillStyle = '#806247';
  c.fillText(entry.date.replaceAll('-', '.'), x, y + 21);
};

/** 받는 중이거나 받지 못한 썸네일도 구분해, 빈 인화지와 그림 중 하나를 고릅니다. */
type Picture = HTMLImageElement | 'loading' | 'failed';

/** 사진과 폰트가 다른 순서로 도착해도 지금 펼친 장만 다시 인쇄합니다. */
export const createSpread = (app: AppBase, parent: Entity, requestRender: () => void) => {
  const left = makeSheet(app, parent, true);
  const right = makeSheet(app, parent, false);
  /** 형광펜만 바뀌어 다시 인쇄할 때 사진을 새로 받지 않습니다. 지금 장의 사진만 남깁니다. */
  const pictures = new Map<string, Picture>();
  let page: NotebookPage | null = null;
  parent.once('destroy', () => {
    page = null;
    pictures.clear();
  });

  const draw = () => {
    for (const sheet of [left, right]) {
      const isLeft = sheet === left;
      sheet.draw(c => {
        paper(c, isLeft);
        if (!page) return deskPreview(c, isLeft);
        const heading = isLeft ? page.heading : null;
        const style = styles[page.locale];
        c.save();
        c.scale(c.canvas.width / W, c.canvas.width / W);
        if (heading) {
          writeHeading(c, heading, style);
          star(c, 620, 80, 21, '#e0a63c', 0.2);
        } else if ((isLeft ? page.left : page.right).length) {
          star(c, 670, H * 0.945, 21, '#7d9a72', -0.17);
        }
        for (const [row, entry] of (isLeft ? page.left : page.right).entries()) {
          const slot = row + (isLeft ? 0 : NOTEBOOK.rows);
          c.save();
          c.translate(0, H * (rowsTop(!!heading) + NOTEBOOK.rowHeight * (row + 0.5)));
          const picture = entry.thumbnail ? (pictures.get(entry.thumbnail) ?? null) : null;
          writeEntry(c, entry, slot, style, picture, page.marked === slot);
          c.restore();
        }
        c.restore();
      });
    }
  };

  /** 기다리는 사이 노트를 내려놓았거나 책장이 숨었으면 다시 그리지 않습니다. */
  const refresh = () => {
    if (!page || !parent.enabled) return;
    draw();
    requestRender();
  };

  /** 아직 없는 글꼴을 요청합니다. 웹 글꼴은 글자별로 나뉘어 있어 이 장에 필요한 조각만 받습니다. */
  const requestFonts = ({ locale, heading, left, right }: NotebookPage) => {
    const entries = [...left, ...right];
    const wanted = [[DATE, entries.map(entry => entry.date ?? '').join('')]];
    if (locale === 'ko' || locale === 'en') {
      if (!fontReady)
        void loadHandwriting().then(() => {
          if (fontReady) refresh();
        });
    } else {
      wanted.push([styles[locale].title, entries.map(entry => entry.title).join('')]);
      if (heading) wanted.push([styles[locale].heading, heading]);
    }
    for (const [font, text] of wanted)
      if (text && !document.fonts.check(font, text))
        void document.fonts.load(font, text).then(refresh, () => undefined);
  };

  /** 글씨는 바로 적고, 썸네일은 도착하는 대로 하나씩 붙입니다. */
  const print = (next: NotebookPage | null) => {
    page = next;
    const urls = new Set(
      [...(next?.left ?? []), ...(next?.right ?? [])].flatMap(entry => entry.thumbnail ?? []),
    );
    for (const url of pictures.keys()) if (!urls.has(url)) pictures.delete(url);
    for (const url of urls) {
      if (pictures.has(url)) continue;
      pictures.set(url, 'loading');
      const photo = new Image();
      photo.crossOrigin = 'anonymous';
      const settle = (picture: Picture) => {
        if (!pictures.has(url)) return;
        pictures.set(url, picture);
        refresh();
      };
      photo.onload = () => settle(photo);
      photo.onerror = () => settle('failed');
      photo.src = url;
    }
    draw();
    if (next) requestFonts(next);
  };
  /** 책상 위의 양쪽 종이에 같은 밝기를 적용합니다. */
  const setBrightness = (value: number) => {
    left.setBrightness(value);
    right.setBrightness(value);
  };
  return { left, right, print, setBrightness };
};
