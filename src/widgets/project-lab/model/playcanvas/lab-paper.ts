import type { AppBase, Entity, StandardMaterial } from 'playcanvas';

import { drawHills } from '@/entities/walker/model/playcanvas/room-binder';
import { createDecal } from '@/entities/walker/model/playcanvas/room-parts';
import {
  NOTEBOOK,
  type NotebookEntry,
  notebookLines,
  type NotebookPage,
  paperEdge,
} from '@/widgets/project-lab/model/notebook-page';

const WIDTH = NOTEBOOK.pageWidth;
const HEIGHT = NOTEBOOK.pageHeight;
const STRIPS = 20;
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
    768,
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

// 류류체에는 가나와 한자, 프랑스어 악센트가 없어 해당 언어는 한 면 전체에 같은 서체를 씁니다.
const handwritingStyle = {
  title: '59px Ryurue, sans-serif',
  body: '45px Ryurue, sans-serif',
  link: '58px Ryurue, sans-serif',
};
const french = '"Chalkboard SE", "Segoe Print", "Chaen Sans", sans-serif';
const japanese = '"Chaen Sans JP", "Chaen Sans", "Hiragino Sans", "Yu Gothic", sans-serif';
const styles = {
  ko: handwritingStyle,
  en: { ...handwritingStyle, title: '51px Ryurue, sans-serif', body: '42px Ryurue, sans-serif' },
  ja: { title: '600 43px ' + japanese, body: '400 34px ' + japanese, link: '500 43px ' + japanese },
  fr: { title: '500 44px ' + french, body: '400 34px ' + french, link: '500 43px ' + french },
};
type PaperStyle = typeof handwritingStyle;

let handwriting: Promise<void> | undefined;
let fontReady = false;

/** 책상에 놓인 동안에는 폰트를 요청하지 않습니다. 내려받지 못한 경우에도 기본 글꼴로 읽을 수 있습니다. */
const loadHandwriting = () => {
  handwriting ??= new FontFace(
    'Ryurue',
    "url('/typography/ownglyph-ryurue.v1.woff2') format('woff2')",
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

/** 인화지와 반투명 종이테이프를 한 장에 그려 넣습니다. 책을 넘겨도 사진은 같은 각도로 붙어 있습니다. */
const photograph = (c: Pen, image: HTMLImageElement, left: boolean) => {
  const scale = Math.min(456 / image.naturalWidth, 248 / image.naturalHeight);
  const w = image.naturalWidth * scale,
    h = image.naturalHeight * scale;
  c.save();
  c.translate(c.canvas.width / 2, 231);
  c.rotate(left ? -0.057 : 0.043);
  c.save();
  c.shadowBlur = 13;
  c.shadowOffsetY = 6;
  c.shadowColor = '#6f513840';
  c.fillStyle = '#fffefb';
  c.fillRect(-w / 2 - 11, -h / 2 - 11, w + 22, h + 27);
  c.restore();
  c.drawImage(image, -w / 2, -h / 2, w, h);
  c.translate(left ? -20 : 14, -h / 2 - 9);
  c.rotate(left ? 0.105 : -0.12);
  c.fillStyle = left ? '#deb46e99' : '#98ae8d99';
  c.beginPath();
  c.moveTo(-84, -22);
  c.lineTo(84, -22);
  for (let i = 1; i <= 10; i++) c.lineTo(i % 2 ? 79 : 84, -22 + 4.4 * i);
  c.lineTo(-84, 22);
  for (let i = 1; i <= 10; i++) c.lineTo(i % 2 ? -79 : -84, 22 - 4.4 * i);
  c.fill();
  c.restore();
};

/** 글자 폭을 먼저 재어 화살표와 글자가 한 덩어리로 링크 가운데에 오도록 합니다. */
const drawLink = (c: Pen, label: string, font: string) => {
  c.save();
  c.translate(c.canvas.width / 2, c.canvas.height * NOTEBOOK.linkRatio);
  c.font = font;
  const width = Math.min(520, c.measureText(label).width);
  c.translate(-(width + 74) / 2, 0);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.fillStyle = c.strokeStyle = '#326354';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, 2);
  c.quadraticCurveTo(20, -2, 49, 0);
  c.moveTo(32, -16);
  c.lineTo(49, 0);
  c.lineTo(32, 17);
  c.stroke();
  c.fillText(label, 74, 0, width);
  c.restore();
};

/** 한 장에 한 글을 인쇄합니다. 사진이 없으면 빈 액자를 그리지 않고 글에 더 많은 줄을 줍니다. */
const writeEntry = (
  c: Pen,
  entry: NotebookEntry,
  left: boolean,
  style: PaperStyle,
  image?: HTMLImageElement,
) => {
  if (image) photograph(c, image, left);
  const measure = (line: string) => c.measureText(line).width;
  const { title: titleFont, body: bodyFont } = style;
  c.font = titleFont;
  const title = notebookLines(entry.title, 578, measure, 3);
  c.font = bodyFont;
  const summary = notebookLines(entry.summary, 562, measure, (image ? 7 : 11) - title.length);

  // 가운데 접힌 부분과 아래 링크를 비우고, 짧은 글도 사진과 링크 사이 가운데에 놓습니다.
  const center = c.canvas.width / 2;
  const height = title.length * 64 + (summary.length ? 26 + summary.length * 56 : 0);
  let y = (image ? 628 : 484) - height / 2;
  c.textBaseline = 'middle';
  c.save();
  c.textAlign = 'center';
  c.font = titleFont;
  c.fillStyle = c.strokeStyle = '#36291f';
  c.lineWidth = 1.4;
  for (const line of title) {
    c.fillText(line, center, y + 32);
    c.strokeText(line, center, y + 32);
    y += 64;
  }
  y += 26;
  c.font = bodyFont;
  c.fillStyle = c.strokeStyle = '#49382d';
  c.lineWidth = 0.75;
  for (const line of summary) {
    c.fillText(line, center, y + 28);
    c.strokeText(line, center, y + 28);
    y += 56;
  }
  c.restore();
  if (entry.linkLabel) drawLink(c, entry.linkLabel, style.link);
};

/** 사진과 폰트가 다른 순서로 도착해도 현재 장만 다시 인쇄합니다. */
export const createSpread = (app: AppBase, parent: Entity, requestRender: () => void) => {
  const left = makeSheet(app, parent, true);
  const right = makeSheet(app, parent, false);
  let revision = 0;
  parent.once('destroy', () => {
    revision++;
  });
  /** 두 쪽은 같은 글꼴을 기다리되, 각 썸네일은 도착 즉시 보여 줍니다. */
  const print = (page: NotebookPage | null) => {
    const current = ++revision;
    const locale = page?.locale ?? 'ko';
    const style = styles[locale];
    const paint = (sheet: typeof left, entry?: NotebookEntry | null) => {
      let image: HTMLImageElement | undefined;
      const draw = () =>
        sheet.draw(c => {
          paper(c, sheet === left);
          if (!page) deskPreview(c, sheet === left);
          else if (entry) writeEntry(c, entry, sheet === left, style, image);
        });
      draw();
      if (!entry) return;
      const refresh = () => {
        if (current !== revision || !parent.enabled) return;
        draw();
        requestRender();
      };
      if (locale === 'ko' || locale === 'en') {
        if (!fontReady)
          void loadHandwriting().then(() => {
            if (fontReady) refresh();
          });
      } else {
        // 웹 글꼴은 글자별로 나뉘어 있습니다. 이 글에 필요한 조각이 도착하면 줄 너비를 다시 잽니다.
        const text = entry.title + entry.summary + (entry.linkLabel ?? '');
        if (!document.fonts.check(style.body, text))
          void document.fonts.load(style.body, text).then(refresh, () => undefined);
      }
      if (!entry.thumbnail) return;
      const photo = new Image();
      photo.crossOrigin = 'anonymous';
      photo.onload = () => {
        image = photo;
        refresh();
      };
      photo.src = entry.thumbnail;
    };
    paint(left, page?.left);
    paint(right, page?.right);
  };
  /** 책상 위의 양쪽 종이에 같은 밝기를 적용합니다. */
  const setBrightness = (value: number) => {
    left.setBrightness(value);
    right.setBrightness(value);
  };
  return { left, right, print, setBrightness };
};
