import { Vec3 } from 'playcanvas';

import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { scatter } from '@/widgets/village/model/village-rocks';

type Stone = Parameters<ShapeBatch['add']>[0];

/**
 * 아래가 넓고 윗면이 비스듬한 돌입니다. 둘레마다 같은 방향으로 모서리를 내고
 * 어깨 높이와 꼭대기의 폭을 달리해, 납작한 돌과 봉긋한 돌이 섞이게 합니다.
 */
const carve = (seed: number) => {
  const sides = 7 + (seed % 3);
  const crown = 0.19 + scatter(seed, 40) * 0.45;
  const lean = (scatter(seed, 41) - 0.5) * 0.52;
  const slope = (scatter(seed, 42) - 0.5) * 0.5;
  const profile = [
    [-0.84, 0.45],
    [-0.46, 0.87],
    [-0.07, 1],
    [0.31, 0.73 + 0.35 * crown],
    [0.69, 0.22 + 0.84 * crown],
    [0.83, crown],
  ];
  const points = profile.flatMap(([height, radius], row) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + scatter(i, seed + 43) * 0.38) * 2 * Math.PI) / sides;
      const r = radius * (0.86 + 0.2 * scatter(i, seed + 55) + 0.055 * scatter(i, row + 63));
      const x = r * Math.cos(angle);
      const y = height + slope * x + (scatter(i, row + seed + 78) - 0.5) * 0.09;
      return new Vec3(x + lean * height, y, r * Math.sin(angle));
    }),
  );
  const radius = Math.max(...points.map(p => p.length()));
  points.forEach(p => p.mulScalar(1 / radius));

  // 바닥에서 올라올수록 빛을 받고, 윗면 바로 아래 깎인 모서리에는 좁은 밝은 띠가 생깁니다.
  const tones = [0.56, 0.63, 0.74, 0.91, 1.03, 1.01];
  const shades: number[] = [];
  // 돌의 어깨 한쪽에서만 이끼가 퍼집니다. 모서리를 공유하는 면은 같은 값을 씁니다.
  const patch = points[4 * sides + ((seed * 5) % sides)];
  const reach = 0.65 + scatter(seed, 34) * 0.21;
  const surfaceMask: number[] = [];
  const uvNormals: number[] = [];
  const shape: Stone = { indices: [], positions: [], normals: [], shades, uvNormals };
  const smooth = points.map(() => new Vec3());
  const faces: { corners: number[]; normal: Vec3 }[] = [];
  /** 이웃한 면의 방향을 모아 모서리를 둥글게 다듬을 때 씁니다. */
  const face = (...corners: number[]) => {
    const [a, b, c] = corners.map(i => points[i]);
    const normal = new Vec3().cross(b.clone().sub(a), c.clone().sub(a)).normalize();
    corners.forEach(i => smooth[i].add(normal));
    faces.push({ corners, normal });
  };
  for (let i = 0; i < points.length - sides; i++) {
    const next = (i + 1) % sides === 0 ? i + 1 - sides : i + 1;
    face(i, i + sides, next + sides, next);
  }
  face(...Array.from({ length: sides }, (_, i) => i));
  face(...Array.from({ length: sides }, (_, i) => points.length - 1 - i));

  smooth.forEach(normal => normal.normalize());
  for (const { corners, normal } of faces) {
    const start = shape.positions.length / 3;
    for (const i of corners) {
      const point = points[i];
      const softened = new Vec3().lerp(normal, smooth[i], 0.7).normalize();
      // 같은 자리는 같은 밝기를 써서 옅은 얼룩이 모서리 너머로 이어집니다.
      shades.push(tones[Math.floor(i / sides)] + (scatter(i, seed + 97) - 0.5) * 0.16);
      surfaceMask.push(Math.max(0, 1 - point.distance(patch) / reach));
      shape.positions.push(point.x, point.y, point.z);
      shape.normals.push(softened.x, softened.y, softened.z);
      uvNormals.push(normal.x, normal.y, normal.z);
    }
    for (let i = 1; i < corners.length - 1; i++)
      shape.indices.push(start, start + i, start + i + 1);
  }
  return { bare: shape, bank: { ...shape, surfaceMask } };
};

const stones = Array.from({ length: 12 }, (_, seed) => carve(seed));

/** 물가와 길가가 원점 중심의 단위 반경 돌을 공유합니다. 물가에만 이끼 마스크가 있습니다. */
export const fieldstone = (seed: number, isBank = false): Stone => {
  const stone = stones[Math.abs(Math.floor(seed)) % stones.length];
  return isBank ? stone.bank : stone.bare;
};
