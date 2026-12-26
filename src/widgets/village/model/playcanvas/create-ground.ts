import {
  ADDRESS_CLAMP_TO_EDGE,
  FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR,
  type GraphicsDevice,
  Mesh,
  PIXELFORMAT_SRGBA8,
  Texture,
} from 'playcanvas';

import {
  GRID_LINE,
  GROUND_GRID,
  GROUND_HEIGHTS,
  VILLAGE_PATHS,
  type VillagePath,
} from '@/widgets/village/model/village-map';

/** 그림을 칠한 땅의 절반 크기(m)입니다. 그 바깥은 가장자리의 풀색이 이어집니다. */
const PAINTED_HALF = 40;
const TEXTURE_SIZE = 1024;
const GRASS = '#a9c98a';
/** 풀밭의 얼룩입니다. 마지막 두 자리는 옅기입니다. */
const PATCHES = ['#b9d49648', '#98bd7e48', '#c3d79c40', '#8fb57c38'];
const PATH_EDGE = '#c9b98d';
const PATH = '#ead9b4';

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

/** 풀밭과 길을 그린 그림입니다. 파일을 받지 않아 바로 보입니다. */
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
  }

  const texture = new Texture(device, {
    addressU: ADDRESS_CLAMP_TO_EDGE,
    addressV: ADDRESS_CLAMP_TO_EDGE,
    anisotropy: 4,
    flipY: false,
    format: PIXELFORMAT_SRGBA8,
    height: TEXTURE_SIZE,
    magFilter: FILTER_LINEAR,
    minFilter: FILTER_LINEAR_MIPMAP_LINEAR,
    mipmaps: true,
    name: 'village-ground',
    width: TEXTURE_SIZE,
  });
  texture.setSource(canvas);

  return texture;
};
