import { BoundingBox, Vec3 } from 'playcanvas';

import type { LeafTarget } from '@/entities/walker/model/playcanvas/leaf-sway';
import {
  lathe,
  type Point,
  polar,
  ring,
  rod,
} from '@/entities/walker/model/playcanvas/room-shapes';
import { post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
/** 흙에서 잎끝까지 휜 잎맥을 따라 잎몸을 접습니다. 아래에서도 보이도록 뒷면도 붙입니다. */
const plantLeaf = (segments: number) => {
  const positions: number[] = [],
    normals: number[] = [],
    shades: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const width = 0.18 * Math.sin(Math.PI * t) ** 0.8 + 0.008;
    for (const side of [-1, 0, 1]) {
      positions.push(side * width, t * (2.3 - 1.54 * t) - Math.abs(side) * width * 0.33, t * t);
      normals.push(side * 0.56, 2 * t, 3.08 * t - 2.3);
      shades.push(0.57 + t * 0.57 + (side === 0 ? 0.1 : 0));
    }
    if (i > 0)
      for (const k of [i * 3, i * 3 + 1]) indices.push(k - 3, k, k + 1, k - 3, k + 1, k - 2);
  }
  return { positions, normals, shades, indices: [...indices, ...indices.slice().reverse()] };
};

/** 바닥의 도기와 책장 위의 작은 화분에 같은 유약과 잎을 씁니다. */
const addPlant = (batch: ShapeBatch, [x, y, z]: Point, scale: number, compact = false) => {
  const sides = compact ? 20 : 32;
  const at: Point = [x, y, z];
  batch.add(
    lathe(
      [
        [0.235, 0, 0.54],
        [0.313, 0.064, 0.86],
        [0.365, 0.16],
        [0.37, 0.285],
        [0.33, 0.383],
        [0.273, 0.457],
        [0.268, 0.53],
        [0.223, 0.53],
      ],
      sides,
    ),
    { at, scale, color: '#ecc99c', surface: 'plaster' },
  );
  batch.add(ring(0.328, 0.218, 0.088, sides), {
    at: [x, y + 0.549 * scale, z],
    scale,
    color: '#ffe0b2',
  });
  batch.add(post(0.231, 0.044, 28), { at: [x, y + 0.524 * scale, z], scale, color: '#503927' });
  const root: Point = [x, y + 0.532 * scale, z];
  const leaf = plantLeaf(compact ? 5 : 8);
  for (let i = 0; i < 12; i++) {
    const h = (0.48 + 0.29 * (i % 3) + 0.11 * Math.sin(i * 2)) * scale;
    const length = (0.61 - (i % 3) * 0.09) * scale;
    batch.add(leaf, {
      finish: 'leaf',
      at: root,
      turn: [0, i * 137.5, 0],
      scale: [0.86 * scale, h, length],
      color: ['#8eac37', '#6c912e', '#9fbd3e', '#7e9d32', '#95b838'][i % 5],
    });
  }
  return root;
};

/** 줄기의 각 마디에 단면을 하나씩 놓고 앞뒤 구간이 같은 단면을 공유하게 잇습니다. */
const vineStem = (nodes: Point[], angle: number) => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const sides = 6;
  const radius = 0.011;
  // 줄기는 화분에서 선반 앞으로 휘므로, 선반의 접선을 기준으로 단면 방향을 유지합니다.
  const across = new Vec3(...polar(1, angle + 90, 0));
  const tangent = new Vec3(),
    u = new Vec3(),
    v = new Vec3(),
    n = new Vec3();
  for (const [i, [x, y, z]] of nodes.entries()) {
    const a = nodes[i - 1] ?? nodes[i],
      b = nodes[i + 1] ?? nodes[i];
    tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    u.cross(tangent, across).normalize();
    v.cross(tangent, u);
    for (let k = 0; k < sides; k++) {
      const t = (k * 2 * Math.PI) / sides;
      n.copy(u).mulScalar(Math.cos(t)).addScaled(v, Math.sin(t));
      normals.push(n.x, n.y, n.z);
      positions.push(x + radius * n.x, y + radius * n.y, z + radius * n.z);
      if (!i) continue;
      const j = i * sides + k,
        next = i * sides + ((k + 1) % sides);
      indices.push(j - sides, next - sides, j, j, next - sides, next);
    }
  }
  // 흙 안에 묻힌 뿌리는 열어 두고 아래에서 보이는 마지막 마디만 둥글게 닫습니다.
  const tip = positions.length / 3;
  const [x, y, z] = nodes[nodes.length - 1];
  positions.push(x + tangent.x * 0.007, y + tangent.y * 0.007, z + tangent.z * 0.007);
  normals.push(tangent.x, tangent.y, tangent.z);
  for (let k = 0; k < sides; k++)
    indices.push(tip - sides + k, tip - sides + ((k + 1) % sides), tip);
  return { positions, normals, indices };
};

/** 흙에서 뻗은 줄기를 화분 입구 위로 둥글게 넘긴 뒤 선반 모서리 앞에서 늘어뜨립니다. */
const addHangingPlant = (batch: ShapeBatch, origin: Point, angle: number, compact = false) => {
  const radius = 5.35;
  const root = addPlant(batch, origin, 0.56, compact);
  const [cx, , cz] = polar(radius, angle, 0);
  /** 줄기의 퍼지는 정도를 유지하고 화분 중심을 새 선반으로 옮깁니다. */
  const place = (r: number, a: number, y: number): Point => {
    const [x, , z] = polar(r, a, y);
    return [x - cx + origin[0], y, z - cz + origin[2]];
  };
  const leaf = plantLeaf(compact ? 5 : 8);
  for (const [i, spread] of [-1.95, 0, 1.84].entries()) {
    const nodes: Point[] = [root];
    /** 줄기 앞쪽으로 짧은 자루를 뻗고 양옆에 잎을 번갈아 붙입니다. */
    const sprout = (j: number, size: number) => {
      const prev = nodes[nodes.length - 1];
      const side = j % 2 ? -1 : 1;
      const [dx, dy, dz] = polar(0.055, angle - 180 + side * 31, -0.017);
      const tip: Point = [prev[0] + dx, prev[1] + dy, prev[2] + dz];
      rod(batch, prev, tip, 0.008, '#66872b', 'leaf');
      batch.add(leaf, {
        finish: 'leaf',
        at: tip,
        turn: [94 + 7 * Math.cos(i + j), angle - 180, side * 19],
        scale: [size * 2, 0.091, size],
        color: j % 2 ? '#71922b' : '#95ac37',
      });
    };
    // 흙과 선반 앞쪽에서는 수직으로, 그 사이에서는 화분 테두리 높이를 넘는 호를 그립니다.
    for (let k = 1; k <= 12; k++) {
      const t = k / 12;
      const reach = t * t * (3 - 2 * t);
      const height = (0.151 + 0.026 * i) * 4 * t * (1 - t) - (0.081 + 0.045 * i) * t;
      nodes.push(
        place(radius - (0.419 + 0.013 * i) * reach, angle + spread * reach, root[1] + height),
      );
      if (k === 7 + (i % 2)) sprout(i === 1 ? 0 : 1, 0.146);
    }
    for (let j = 0; j < 5 - i; j++) {
      if (j > 0)
        nodes.push(
          place(
            4.936 + 0.018 * Math.cos(j + i),
            angle + spread + 0.25 * Math.sin(i + j),
            nodes[nodes.length - 1][1] - 0.152,
          ),
        );
      sprout(j, 0.181 - 0.006 * j);
    }
    batch.add(vineStem(nodes, angle), { color: '#5e7b2a', finish: 'leaf' });
  }
  return root;
};

/** 잎과 줄기도 가구에 합친 채, 흙의 중심과 잎이 차지하는 범위만 입력 판정에 남깁니다. */
export const addRoomPlant = (
  batch: ShapeBatch,
  origin: Point,
  options: { scale: number; compact?: boolean } | { shelfAngle: number; compact?: boolean },
): LeafTarget => {
  const hanging = 'shelfAngle' in options;
  const root = hanging
    ? addHangingPlant(batch, origin, options.shelfAngle, options.compact)
    : addPlant(batch, origin, options.scale, options.compact);
  const half = hanging ? 0.42 : 0.64 * options.scale;
  const bounds = new BoundingBox(
    new Vec3(root[0], root[1] + (hanging ? 0.05 : 0.17 * options.scale), root[2]),
    new Vec3(half, hanging ? 0.55 : 0.71 * options.scale, half),
  );
  if (hanging)
    bounds.add(
      new BoundingBox(
        new Vec3(...polar(-0.45, options.shelfAngle, -0.42)).add(new Vec3(...root)),
        new Vec3(0.28, 0.44, 0.18),
      ),
    );
  return {
    name: hanging ? 'shelfPlant' : 'floorPlant',
    bounds,
    root,
    reach: hanging ? 1.04 : 1.04 * options.scale,
  };
};
