import { post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import type { Finish } from '@/entities/walker/model/playcanvas/surface';

export type Point = readonly [number, number, number];
export const RAD = Math.PI / 180;

/** 방 중앙에서 +Z를 0도로, 오른쪽을 90도로 잡아 원호 위의 자리를 구합니다. */
export const polar = (radius: number, angle: number, y: number): Point => [
  radius * Math.sin(angle * RAD),
  y,
  radius * Math.cos(angle * RAD),
];

/**
 * 반지름·높이 단면을 Y축 둘레로 돌립니다. 단면의 오른쪽이 바깥이므로 안벽은 위에서 아래로 그립니다.
 * 각 구간이 따로 법선을 가져 좁은 사면에는 빛이 걸리고, 원주 방향으로는 이음매가 보이지 않습니다.
 */
export const lathe = (
  profile: readonly (readonly [radius: number, y: number, shade?: number])[],
  sides: number,
  from = 0,
  to = 360,
) => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [],
    wrap: number[] = [];
  const girth = Math.max(...profile.map(([r]) => r)) * 2 * Math.PI;
  // 수평인 선반 윗면에도 깊이만큼 결이 이어지도록 단면을 따라 잰 거리를 씁니다.
  let distance = 0;
  for (let k = 1; k < profile.length; k++) {
    const [r1, y1] = profile[k - 1],
      [r2, y2] = profile[k];
    const nr = y2 - y1,
      ny = r1 - r2;
    const end = distance + Math.hypot(nr, ny);
    for (let i = 0; i <= sides; i++) {
      const angle = from + ((to - from) * i) / sides;
      const start = positions.length / 3;
      for (const j of [k - 1, k]) {
        const [radius, y, shade = 1] = profile[j];
        positions.push(...polar(radius, angle, y));
        normals.push(...polar(nr, angle, ny));
        shades.push(shade);
        wrap.push((girth * (angle - from)) / 360, j === k ? end : distance);
      }
      if (i < sides) {
        if (r1) indices.push(start, start + 2, start + 1);
        if (r2) indices.push(start + 1, start + 2, start + 3);
      }
    }
    distance = end;
  }
  // 단순한 봉과 중앙까지 채운 원판은 원통처럼 단면만 따로 펼칩니다.
  // 가운데가 빈 선반과 몰딩은 윗면까지 단면을 따라 결이 이어집니다.
  return {
    positions,
    normals,
    indices,
    shades,
    wrap,
    roundSides: profile.length === 2 || profile.some(([r]) => r === 0) ? sides : undefined,
    openWrap: Math.abs(to - from) < 360,
  };
};

/** 내외경이 있는 둥근 몰딩입니다. 위아래 모서리를 좁게 깎아 금속과 목재의 두께를 드러냅니다. */
export const ring = (
  outer: number,
  inner: number,
  height: number,
  sides = 32,
  from = 0,
  to = 360,
) => {
  const h = height / 2,
    b = Math.min(0.026, h * 0.38, (outer - inner) * 0.26);
  return lathe(
    [
      [inner + b, -h],
      [outer - b, -h],
      [outer, -h + b],
      [outer, h - b],
      [outer - b, h, 1.07],
      [inner + b, h],
      [inner, h - b],
      [inner, -h + b, 0.84],
      [inner + b, -h],
    ],
    sides,
    from,
    to,
  );
};

/** 두 점을 잇는 가는 봉을 더합니다. 별자리의 점선과 줄기처럼 공간에 비스듬히 놓인 부품에 씁니다. */
export const rod = (
  batch: ShapeBatch,
  a: Point,
  b: Point,
  r: number,
  color: string,
  finish?: Finish,
) => {
  const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  batch.add(post(r, Math.hypot(x, y, z), 6), {
    at: [a[0] + x / 2, a[1] + y / 2, a[2] + z / 2],
    turn: [Math.atan2(Math.hypot(x, z), y) / RAD, Math.atan2(x, z) / RAD, 0],
    color,
    finish,
  });
};

/** 돔과 책등에 붙이는 작은 육각 점과 네 갈래 별입니다. 옆이나 뒤가 보이지 않아 구를 만들 필요가 없습니다. */
export const starFace = (sparkle: boolean) => {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const count = sparkle ? 8 : 6;
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count;
    const radius = sparkle && i % 2 ? 0.32 : 1;
    positions.push(radius * Math.cos(angle), radius * Math.sin(angle), 0);
    normals.push(0, 0, 1);
    if (sparkle) indices.push(count, i, (i + 1) % count);
    else if (i >= 2) indices.push(0, i - 1, i);
  }
  if (sparkle) {
    positions.push(0, 0, 0);
    normals.push(0, 0, 1);
  }
  return { positions, normals, indices };
};
