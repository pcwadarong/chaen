import {
  ADDRESS_CLAMP_TO_EDGE,
  FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR,
  type GraphicsDevice,
  Mesh,
  PIXELFORMAT_RGBA8,
  PIXELFORMAT_SRGBA8,
  Texture,
} from 'playcanvas';

import { GRID_LINE, GROUND_GRID, GROUND_HEIGHTS } from '@/widgets/village/model/village-ground';
import {
  VILLAGE_LEDGES,
  VILLAGE_PATHS,
  VILLAGE_PLAZA,
  type VillagePath,
} from '@/widgets/village/model/village-map';
import { RIVER_LINE, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { VILLAGE_SOLIDS } from '@/widgets/village/model/village-solids';

/** 그림을 칠한 땅의 절반 크기(m)입니다. 그 바깥은 가장자리의 풀색이 이어집니다. */
const PAINTED_HALF = 32;
const TEXTURE_SIZE = 1024;
const GRASS = '#8fc45f';
/** 풀밭의 얼룩입니다. 마지막 두 자리는 옅기입니다. */
const PATCHES = ['#a3d06a50', '#7cb85650', '#b2d67440', '#74b05a40'];
const PATH_EDGE = '#c9a86c';
const PATH = '#eccf96';
const PLAZA = { joint: '#c49f6c', stones: ['#f0d9a9', '#e8c994', '#f5e3bd', '#eccca0'] } as const;
/** 물가로 갈수록 젖은 흙입니다. 폭(m)은 물의 가장자리에서 잽니다. */
const SHORES = [
  { color: '#a3c263', extra: 1.9 },
  { color: '#dfc283', extra: 1.35 },
  { color: '#bd9a63', extra: 0.6 },
] as const;

/** 땅의 삼각형입니다. 칸을 나누는 방향이 `heightAt`과 같아야 발이 땅에 닿습니다. */
export const createGroundMesh = (device: GraphicsDevice) => {
  const { half, step } = GROUND_GRID;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const last = GRID_LINE - 1;
  const at = (column: number, row: number) =>
    GROUND_HEIGHTS[
      Math.min(last, Math.max(0, row)) * GRID_LINE + Math.min(last, Math.max(0, column))
    ];

  for (let row = 0; row < GRID_LINE; row += 1) {
    for (let column = 0; column < GRID_LINE; column += 1) {
      const x = column * step - half;
      const z = row * step - half;
      const slopeX = (at(column - 1, row) - at(column + 1, row)) / (2 * step);
      const slopeZ = (at(column, row - 1) - at(column, row + 1)) / (2 * step);
      const length = Math.hypot(slopeX, 1, slopeZ);
      positions.push(x, at(column, row), z);
      normals.push(slopeX / length, 1 / length, slopeZ / length);
      uvs.push((x / PAINTED_HALF + 1) / 2, (z / PAINTED_HALF + 1) / 2);
      if (row === last || column === last) continue;
      const corner = row * GRID_LINE + column;
      const below = corner + GRID_LINE;
      indices.push(corner, below, below + 1, corner, below + 1, corner + 1);
    }
  }

  const mesh = new Mesh(device);
  mesh.setPositions(positions);
  mesh.setNormals(normals);
  mesh.setUvs(0, uvs);
  mesh.setIndices(indices);
  mesh.update();

  return mesh;
};

/** 땅의 자리를 그림의 자리로 바꿉니다. */
const toPixel = (meters: number) => ((meters / PAINTED_HALF + 1) / 2) * TEXTURE_SIZE;

/** 길의 점을 부드러운 곡선으로 잇습니다. */
const tracePath = (context: CanvasRenderingContext2D, { points }: VillagePath) => {
  const [first, ...rest] = points.map(([x, z]) => [toPixel(x), toPixel(z)] as const);
  context.beginPath();
  context.moveTo(...first);
  rest.forEach(([x, y], index) => {
    const next = rest[index + 1];
    if (next) context.quadraticCurveTo(x, y, (x + next[0]) / 2, (y + next[1]) / 2);
    else context.lineTo(x, y);
  });
};

/** 강의 가운데를 따라 선을 긋습니다. */
const traceRiver = (context: CanvasRenderingContext2D) => {
  context.beginPath();
  RIVER_LINE.forEach(({ x, z }) => context.lineTo(toPixel(x), toPixel(z)));
};

/** 칠한 캔버스를 텍스처로 올립니다. */
const uploadPainting = (
  device: GraphicsDevice,
  canvas: HTMLCanvasElement,
  name: string,
  format: number,
) => {
  const texture = new Texture(device, {
    addressU: ADDRESS_CLAMP_TO_EDGE,
    addressV: ADDRESS_CLAMP_TO_EDGE,
    anisotropy: 4,
    flipY: false,
    format,
    height: TEXTURE_SIZE,
    magFilter: FILTER_LINEAR,
    minFilter: FILTER_LINEAR_MIPMAP_LINEAR,
    mipmaps: true,
    name,
    width: TEXTURE_SIZE,
  });
  texture.setSource(canvas);

  return texture;
};

/** 광장의 돌바닥입니다. 가운데의 둥근 돌을 고리 모양으로 둘러쌉니다. */
const paintPlaza = (context: CanvasRenderingContext2D, perMeter: number) => {
  const { radius, x, z } = VILLAGE_PLAZA;
  const [centerX, centerY] = [toPixel(x), toPixel(z)];
  const ringWidth = 0.8;
  const rings = Math.round(radius / ringWidth);
  const joint = 0.07 * perMeter;

  context.fillStyle = PLAZA.joint;
  context.beginPath();
  context.arc(centerX, centerY, (radius + 0.15) * perMeter, 0, Math.PI * 2);
  context.fill();
  for (let ring = 0; ring < rings; ring += 1) {
    const inner = ring * ringWidth * perMeter;
    const outer = (ring + 1) * ringWidth * perMeter - joint;
    const count = ring === 0 ? 1 : 5 + ring * 6;
    for (let index = 0; index < count; index += 1) {
      const from = ((index + ring * 0.37) / count) * Math.PI * 2;
      // 돌 사이의 틈은 어느 고리에서나 같은 폭입니다.
      const gap = count === 1 ? 0 : joint / outer;
      const to = from + (Math.PI * 2) / count - gap;
      context.fillStyle = PLAZA.stones[(index * 7 + ring * 3) % PLAZA.stones.length];
      context.beginPath();
      context.arc(centerX, centerY, outer, from, to);
      if (ring > 0) context.arc(centerX, centerY, inner, to, from, true);
      context.fill();
    }
  }
};

/** 밑동 밖으로 그늘이 번지는 폭(m)입니다. 밑동에 딱 맞추면 짙은 쪽이 물건에 가려 안 보입니다. */
const CONTACT_SPREAD = 0.35;

/**
 * 건물, 나무, 등의 밑동을 두르는 옅은 그늘입니다. 없으면 물건이 땅에서 떠 보입니다.
 *
 * 흐린 그림자만 남기려고 도형은 캔버스 밖에 그립니다. `filter`의 흐림은 Safari 캔버스에 없습니다.
 */
const paintContact = (context: CanvasRenderingContext2D, perMeter: number) => {
  const away = TEXTURE_SIZE * 2;
  context.save();
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = '#0000ff';
  context.shadowOffsetX = away;
  VILLAGE_SOLIDS.forEach(solid => {
    const [x, z] = [toPixel(solid.x) - away, toPixel(solid.z)];
    context.beginPath();
    if (solid.kind === 'box') {
      const [halfX, halfZ] = [
        (solid.halfX + CONTACT_SPREAD) * perMeter,
        (solid.halfZ + CONTACT_SPREAD) * perMeter,
      ];
      context.shadowColor = '#0000ffc0';
      context.shadowBlur = 0.9 * perMeter;
      context.rect(x - halfX, z - halfZ, halfX * 2, halfZ * 2);
    } else {
      // 잎이 넓은 나무는 그늘도 넓고 옅습니다.
      const radius = Math.max(solid.radius + CONTACT_SPREAD / 2, (solid.crown?.radius ?? 0) * 0.8);
      context.shadowColor = solid.crown ? '#0000ff98' : '#0000ffb0';
      context.shadowBlur = Math.max(0.3, radius) * perMeter;
      context.arc(x, z, radius * perMeter, 0, Math.PI * 2);
    }
    context.fill();
  });
  VILLAGE_LEDGES.forEach(({ front, halfX, x }) => {
    context.shadowColor = '#0000ffa0';
    context.shadowBlur = 0.6 * perMeter;
    context.fillRect(
      toPixel(x - halfX) - away,
      toPixel(front) - 0.4 * perMeter,
      halfX * 2 * perMeter,
      0.5 * perMeter,
    );
  });
  context.restore();
};

/**
 * 그림의 가장자리를 한 색으로 덮습니다. 가장자리의 색은 그림 밖으로 끝없이 늘어나서,
 * 길이나 물가가 닿아 있으면 먼 언덕까지 흙빛이 됩니다.
 */
const paintBorder = (context: CanvasRenderingContext2D, color: string) => {
  const width = 14;
  context.save();
  context.strokeStyle = color;
  context.lineCap = 'butt';
  // 안쪽으로 갈수록 옅어지게 겹쳐 칠합니다.
  for (let step = 0; step < width; step += 1) {
    context.globalAlpha = step === 0 ? 1 : 1 - step / width;
    context.lineWidth = 2;
    context.strokeRect(step, step, TEXTURE_SIZE - step * 2, TEXTURE_SIZE - step * 2);
  }
  context.restore();
};

/** 풀밭, 길, 광장, 물가를 그린 그림입니다. 파일을 받지 않아 바로 보입니다. */
export const createGroundTexture = (device: GraphicsDevice) => {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');

  if (context) {
    context.fillStyle = GRASS;
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    for (let index = 0; index < 260; index += 1) {
      // 늘 같은 그림이 나오도록 난수 대신 번호로 흩뿌립니다.
      const spread = (seed: number) => {
        const value = Math.sin(index * seed) * 43758.5453;

        return value - Math.floor(value);
      };
      const radius = 14 + spread(3.7) * 34;
      const room = TEXTURE_SIZE - radius * 2 - 4;
      context.fillStyle = PATCHES[index % PATCHES.length];
      context.beginPath();
      context.ellipse(
        radius + 2 + spread(12.9898) * room,
        radius + 2 + spread(78.233) * room,
        radius,
        radius * (0.5 + spread(5.1) * 0.5),
        spread(9.3) * Math.PI,
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    const perMeter = TEXTURE_SIZE / (PAINTED_HALF * 2);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    // 가장자리를 모두 먼저 칠해, 길이 만나는 곳에 줄이 생기지 않게 합니다.
    [
      { color: PATH_EDGE, extra: 0.35 },
      { color: PATH, extra: 0 },
    ].forEach(({ color, extra }) => {
      context.strokeStyle = color;
      VILLAGE_PATHS.forEach(path => {
        context.lineWidth = (path.width + extra) * perMeter;
        tracePath(context, path);
        context.stroke();
      });
    });
    paintPlaza(context, perMeter);

    // 길은 다리에서 끊기고 물가가 그 위를 덮습니다.
    SHORES.forEach(({ color, extra }) => {
      context.strokeStyle = color;
      context.lineWidth = (VILLAGE_RIVER.halfWidth + extra) * 2 * perMeter;
      traceRiver(context);
      context.stroke();
    });
    paintBorder(context, GRASS);
  }

  return uploadPainting(device, canvas, 'village-ground', PIXELFORMAT_SRGBA8);
};

/**
 * 땅의 어디가 흙(빨강)이고 돌(초록)인지, 물건 밑이라 어두운지(파랑) 칠한 그림입니다. 나머지는 풀입니다.
 */
export const createGroundKinds = (device: GraphicsDevice) => {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');

  if (context) {
    const perMeter = TEXTURE_SIZE / (PAINTED_HALF * 2);
    context.fillStyle = '#000000';
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    context.strokeStyle = '#ff0000';
    context.lineCap = 'round';
    context.lineJoin = 'round';
    VILLAGE_PATHS.forEach(path => {
      context.lineWidth = (path.width + 0.1) * perMeter;
      tracePath(context, path);
      context.stroke();
    });
    context.lineWidth = (VILLAGE_RIVER.halfWidth + 1.35) * 2 * perMeter;
    traceRiver(context);
    context.stroke();
    context.fillStyle = '#00ff00';
    context.beginPath();
    context.arc(
      toPixel(VILLAGE_PLAZA.x),
      toPixel(VILLAGE_PLAZA.z),
      (VILLAGE_PLAZA.radius + 0.1) * perMeter,
      0,
      Math.PI * 2,
    );
    context.fill();
    paintContact(context, perMeter);
    paintBorder(context, '#000000');
  }

  return uploadPainting(device, canvas, 'village-kinds', PIXELFORMAT_RGBA8);
};
