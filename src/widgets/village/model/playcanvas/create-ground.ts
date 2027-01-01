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

import { createPlazaStones } from '@/widgets/village/model/playcanvas/plaza-stones';
import { GRID_LINE, GROUND_GRID, GROUND_HEIGHTS } from '@/widgets/village/model/village-ground';
import { LEAF_REACH, springTree } from '@/widgets/village/model/village-leaves';
import {
  CAMPFIRE,
  FLOWER_BEDS,
  VILLAGE_LEDGES,
  VILLAGE_PATHS,
  VILLAGE_PLAZA,
  VILLAGE_SIGNPOST,
  VILLAGE_TREES,
  type VillagePath,
} from '@/widgets/village/model/village-map';
import { MEADOW_ROCKS } from '@/widgets/village/model/village-meadow';
import { RIVER_LINE, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { CATTAILS } from '@/widgets/village/model/village-rocks';
import type { VillageSeason } from '@/widgets/village/model/village-season';
import { type Solid, VILLAGE_SOLIDS } from '@/widgets/village/model/village-solids';

/** 그림을 칠한 땅의 절반 크기(m)입니다. 그 바깥은 가장자리의 풀색이 이어집니다. */
const PAINTED_HALF = 32;
const TEXTURE_SIZE = 1024;

/** 풀밭과 강둑의 색입니다. 길은 마른 풀 사이에서도 밝게, 눈밭에서는 한 톤 어둡게 남깁니다. */
const GROUND = {
  spring: {
    field: '#99bf58',
    patches: ['#d1e87532', '#74ac5442', '#b0dd703c', '#659c482b'],
    bank: '#accd6e',
    edge: '#c9a86c',
    path: '#eccf96',
  },
  summer: {
    field: '#639d4a',
    patches: ['#b2d86132', '#478f5242', '#95c85a3c', '#377e452b'],
    bank: '#83ae56',
    edge: '#c9a86c',
    path: '#eccf96',
  },
  autumn: {
    field: '#c69949',
    patches: ['#f1bc5332', '#ad753842', '#e5c06a3c', '#95843942'],
    bank: '#d5ad5c',
    edge: '#b08753',
    path: '#f2d59f',
  },
  winter: {
    field: '#d9e8f6',
    patches: ['#ffffff60', '#9cbbdd32', '#f6fbff55', '#abc7e437'],
    bank: '#c1d4e5',
    edge: '#ac9e96',
    path: '#cebaa1',
  },
} as const;

/** 땅의 삼각형입니다. 칸을 나누는 방향이 `heightAt`과 같아야 발이 땅에 닿습니다. */
export const createGroundMesh = (device: GraphicsDevice) => {
  const { half, step } = GROUND_GRID;
  const { positions, normals, indices, colors } = createPlazaStones();
  const offset = positions.length / 3;
  const uvs: number[] = [];
  for (let i = 0; i < positions.length; i += 3)
    uvs.push((positions[i] / PAINTED_HALF + 1) / 2, (positions[i + 2] / PAINTED_HALF + 1) / 2);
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
      // 줄눈 바닥까지 땅을 조금 내려 광장 표면을 뚫지 않게 합니다.
      const distance = Math.hypot(x - VILLAGE_PLAZA.x, z - VILLAGE_PLAZA.z);
      const bed = Math.min(1, Math.max(0, (VILLAGE_PLAZA.radius + step - distance) / step));
      positions.push(x, at(column, row) - bed * 0.055, z);
      colors.push(0, 0, 0, 0);
      normals.push(slopeX / length, 1 / length, slopeZ / length);
      uvs.push((x / PAINTED_HALF + 1) / 2, (z / PAINTED_HALF + 1) / 2);
      if (row === last || column === last) continue;
      const corner = offset + row * GRID_LINE + column;
      if (distance < VILLAGE_PLAZA.radius - 1.5 * step) continue;
      const below = corner + GRID_LINE;
      indices.push(corner, below, below + 1, corner, below + 1, corner + 1);
    }
  }

  const mesh = new Mesh(device);
  mesh.setPositions(positions);
  mesh.setNormals(normals);
  mesh.setColors32(colors);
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

/** 모닥불과 양옆 통나무 자리에 흙길과 같은 재질로 작은 공터를 냅니다. */
const paintClearing = (context: CanvasRenderingContext2D, perMeter: number, extra: number) => {
  context.fillStyle = context.strokeStyle;
  context.beginPath();
  context.ellipse(
    toPixel(CAMPFIRE.x),
    toPixel(CAMPFIRE.z),
    (2.25 + extra) * perMeter,
    (1.65 + extra) * perMeter,
    -0.18,
    0,
    Math.PI * 2,
  );
  context.fill();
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

/** 밑동 밖으로 그늘이 번지는 폭(m)입니다. 밑동에 딱 맞추면 짙은 쪽이 물건에 가려 안 보입니다. */
const CONTACT_SPREAD = 0.35;

/** 이정표의 판도 충돌 검사에서는 잎과 같은 취급이므로 나무 그늘만 따로 넓히고 짙게 합니다. */
export const contactShade = (solid: Extract<Solid, { kind: 'circle' }>, season: VillageSeason) => {
  const base = solid.radius + CONTACT_SPREAD / 2;
  if (!solid.crown) return { radius: base, opacity: 0.69 };
  const sign = solid.x === VILLAGE_SIGNPOST.x && solid.z === VILLAGE_SIGNPOST.z;
  const dense = season === 'summer' && !sign;
  return {
    radius: Math.max(base, solid.crown.reach * (dense ? 1 : 0.65)),
    opacity: dense ? 0.86 : 0.41,
  };
};

/**
 * 건물, 나무, 등의 밑동을 두르는 옅은 그늘입니다. 없으면 물건이 땅에서 떠 보입니다.
 *
 * 흐린 그림자만 남기려고 도형은 캔버스 밖에 그립니다. `filter`의 흐림은 Safari 캔버스에 없습니다.
 */
const paintContact = (
  context: CanvasRenderingContext2D,
  perMeter: number,
  season: VillageSeason,
) => {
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
      context.save();
      context.translate(x, z);
      context.rotate((-solid.turn * Math.PI) / 180);
      context.rect(-halfX, -halfZ, halfX * 2, halfZ * 2);
      context.restore();
    } else {
      const { radius, opacity } = contactShade(solid, season);
      context.shadowColor = `rgba(0, 0, 255, ${opacity})`;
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
  // 낮은 조약돌도 잔디에 닿아 보이도록 돌의 긴 축과 같은 방향으로 그늘을 둡니다.
  context.shadowColor = '#0000ffd0';
  context.shadowBlur = 0.19 * perMeter;
  for (const { x, z, size, width, turn } of MEADOW_ROCKS) {
    context.beginPath();
    context.ellipse(
      toPixel(x) - away,
      toPixel(z),
      width * perMeter,
      size * perMeter,
      -turn,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  // 화단 가장자리와 경계석 바깥에 닿는 좁은 그늘입니다.
  context.shadowColor = '#0000ffe6';
  context.shadowBlur = 0.42 * perMeter;
  for (const { x, z } of FLOWER_BEDS) {
    context.beginPath();
    context.ellipse(
      toPixel(x) - away,
      toPixel(z) + 0.1 * perMeter,
      0.72 * perMeter,
      0.48 * perMeter,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  context.strokeStyle = '#0000ff';
  context.shadowColor = '#0000ffb0';
  context.shadowBlur = 0.16 * perMeter;
  context.lineWidth = 0.17 * perMeter;
  context.beginPath();
  context.arc(
    toPixel(VILLAGE_PLAZA.x) - away,
    toPixel(VILLAGE_PLAZA.z),
    VILLAGE_PLAZA.radius * perMeter,
    0,
    Math.PI * 2,
  );
  context.stroke();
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

/** 풀밭, 길, 물가를 그린 그림입니다. 파일을 받지 않아 바로 보입니다. */
export const createGroundTexture = (device: GraphicsDevice, season: VillageSeason) => {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');

  if (context) {
    const { field, patches, bank, edge, path: dirt } = GROUND[season];
    context.fillStyle = field;
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    for (let index = 0; index < 940; index += 1) {
      // 늘 같은 그림이 나오도록 난수 대신 번호로 흩뿌립니다.
      const spread = (seed: number) => {
        const value = Math.sin(index * seed) * 43758.5453;

        return value - Math.floor(value);
      };
      const radius = 3 + spread(3.7) * 19;
      const room = TEXTURE_SIZE - radius * 2 - 4;
      context.fillStyle = patches[index % patches.length];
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
      { color: edge, extra: 0.35 },
      { color: dirt, extra: 0 },
    ].forEach(({ color, extra }) => {
      context.strokeStyle = color;
      paintClearing(context, perMeter, extra / 2);
      VILLAGE_PATHS.forEach(path => {
        context.lineWidth = (path.width + extra) * perMeter;
        tracePath(context, path);
        context.stroke();
      });
    });

    // 길은 다리에서 끊기고 물가가 그 위를 덮습니다.
    [
      { color: bank, extra: 1.9 },
      { color: '#dfc283', extra: 1.35 },
      { color: '#bd9a63', extra: 0.6 },
    ].forEach(({ color, extra }) => {
      context.strokeStyle = color;
      context.lineWidth = (VILLAGE_RIVER.halfWidth + extra) * 2 * perMeter;
      traceRiver(context);
      context.stroke();
    });
    // 봄에만 꽃이 핀 나무 아래의 풀밭과 길을 물들입니다. 마을 입장 때 바닥 그림에 한 번만 칠합니다.
    if (season === 'spring') {
      VILLAGE_TREES.forEach(({ x, z, scale }, index) => {
        const { blossom, colors } = springTree(index);
        if (!blossom) return;
        const u = toPixel(x);
        const v = toPixel(z);
        const radius = LEAF_REACH * scale * perMeter * 1.5;
        const blush = context.createRadialGradient(u, v, 0, u, v, radius);
        blush.addColorStop(0, colors[0] + '99');
        blush.addColorStop(0.5, colors[1] + '66');
        blush.addColorStop(1, colors[1] + '00');
        context.fillStyle = blush;
        context.fillRect(u - radius, v - radius, radius * 2, radius * 2);
      });
    }
    paintBorder(context, field);
  }

  return uploadPainting(device, canvas, 'village-ground', PIXELFORMAT_SRGBA8);
};

/**
 * 흙길(빨강), 부들 밑동의 이끼(초록), 물건 밑의 그늘(파랑)입니다. 광장 범위는 메시에서 구합니다.
 */
export const createGroundKinds = (device: GraphicsDevice, season: VillageSeason) => {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');

  if (context) {
    const perMeter = TEXTURE_SIZE / (PAINTED_HALF * 2);
    context.fillStyle = '#000000';
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    context.strokeStyle = '#ff0000';
    paintClearing(context, perMeter, 0.05);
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
    // 바닥 재질 그림의 빈 초록 채널에만 이끼의 농도를 더합니다.
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const { x, z, angle } of CATTAILS) {
      const u = toPixel(x),
        v = toPixel(z);
      const radius = perMeter * 0.25;
      const stain = context.createRadialGradient(u, v, 0, u, v, radius);
      stain.addColorStop(0, '#00ff00');
      stain.addColorStop(1, '#000000');
      context.fillStyle = stain;
      context.beginPath();
      context.ellipse(u, v, radius, radius * 0.79, angle, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    paintContact(context, perMeter, season);
    paintBorder(context, '#000000');
  }

  return uploadPainting(device, canvas, 'village-kinds', PIXELFORMAT_RGBA8);
};
