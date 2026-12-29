import { lathe, RAD } from '@/entities/walker/model/playcanvas/room-shapes';

/** 사진과 인쇄 선에 쓰는 단면입니다. 윤곽을 앞에서 보아 반시계 방향으로 잇습니다. */
export const ink = (points: readonly (readonly [number, number])[]) => ({
  positions: points.flatMap(([x, y]) => [x, y, 0]),
  normals: points.flatMap(() => [0, 0, 1]),
  indices: points.slice(2).flatMap((_, i) => [0, i + 1, i + 2]),
});

/** 얇은 부품의 뒷면은 바탕에 붙어 있습니다. 옆면과 가장자리의 밝은 사면만 남깁니다. */
export const panel = (w: number, h: number, r = 0, d = 0) => {
  const points: [number, number][] = [];
  const segments = r >= 0.032 ? 3 : r >= 0.012 ? 2 : 1;
  const step = 90 / segments;
  for (const [x, y, a] of [
    [1, 1, 0],
    [-1, 1, 90],
    [-1, -1, 180],
    [1, -1, 270],
  ]) {
    for (let i = 0; i <= (r ? segments : 0); i++) {
      const t = (a + i * step) * RAD;
      points.push([x * (w / 2 - r) + r * Math.cos(t), y * (h / 2 - r) + r * Math.sin(t)]);
    }
  }
  const shape = ink(points);
  if (!d) return shape;
  const { positions, normals, indices } = shape;
  const n = points.length;
  const bevel = Math.min(d * 0.43, r * 0.45);
  for (const [i, [x, y]] of points.entries()) {
    const a = (Math.floor(i / (segments + 1)) * 90 + (i % (segments + 1)) * step) * RAD;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    positions.splice(i * 3, 3, x - dx * bevel, y - dy * bevel, d);
    positions.push(x, y, d - bevel, x, y, 0);
    normals.push(dx, dy, 0.28, dx, dy, 0);
    const j = (i + 1) % n,
      b = n + 2 * i,
      c = n + 2 * j;
    indices.push(i, b, c, i, c, j, b, b + 1, c + 1, b, c + 1, c);
  }
  return shape;
};

/** 황동 고리는 종이에 묻히는 반원 아래를 비웁니다. */
export const loop = (
  radius: number,
  wire: number,
  sides: number,
  from: number,
  to: number,
  sections = 6,
) => {
  const shape = lathe(
    Array.from(
      { length: sections + 1 },
      (_, i) =>
        [
          radius + wire * Math.cos((2 * i * Math.PI) / sections),
          wire * Math.sin((2 * i * Math.PI) / sections),
        ] as const,
    ),
    sides,
    from,
    to,
  );
  // 각 고리의 중심선을 기준으로 법선을 이어 금속에 맺히는 빛이 끊기지 않게 합니다.
  for (let i = 0; i < shape.positions.length; i += 3) {
    const x = shape.positions[i],
      z = shape.positions[i + 2];
    const k = 1 - radius / Math.hypot(x, z);
    shape.normals[i] = x * k;
    shape.normals[i + 1] = shape.positions[i + 1];
    shape.normals[i + 2] = z * k;
  }
  return shape;
};

/** 같은 풍경을 사무실의 입체 사진과 연구실의 종이 캔버스에 각자 맞는 크기로 옮깁니다. */
export const drawHills = (
  draw: (color: string, layer: number, points: readonly (readonly [number, number])[]) => void,
) => {
  for (const [u, v] of [
    [-0.29, 0.24],
    [0.25, 0.31],
  ]) {
    draw('#fff4ce', 1, [
      [u - 0.135, v],
      [u + 0.135, v],
      [u + 0.1, v + 0.064],
      [u + 0.04, v + 0.088],
      [u, v + 0.15],
      [u - 0.06, v + 0.13],
    ]);
  }
  draw('#87ad53', 1, [
    [-0.5, -0.28],
    [0.24, -0.28],
    [-0.1, -0.06],
    [-0.25, 0.018],
    [-0.36, 0.01],
    [-0.5, -0.065],
  ]);
  draw('#639447', 2, [
    [-0.32, -0.3],
    [0.5, -0.3],
    [0.5, 0.035],
    [0.33, 0.092],
    [0.23, 0.084],
    [0.1, 0.02],
  ]);
  draw('#acc752', 3, [
    [-0.5, -0.44],
    [-0.48, -0.483],
    [-0.45, -0.5],
    [0.45, -0.5],
    [0.48, -0.483],
    [0.5, -0.44],
    [0.5, -0.28],
    [0.05, -0.19],
    [-0.25, -0.184],
    [-0.5, -0.22],
  ]);
};
