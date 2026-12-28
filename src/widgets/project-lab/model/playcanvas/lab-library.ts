import { Vec3 } from 'playcanvas';

import { ball, box, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  lathe,
  type Point,
  polar,
  RAD,
  ring,
  rod,
} from '@/widgets/project-lab/model/playcanvas/lab-shapes';
import { addShelfBooks } from '@/widgets/project-lab/model/playcanvas/lab-shelf-books';

/** 흙에서 잎끝까지 휜 잎맥을 따라 잎몸을 접습니다. 아래에서도 보이도록 뒷면도 붙입니다. */
const plantLeaf = () => {
  const positions: number[] = [],
    normals: number[] = [],
    shades: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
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
const addPlant = (batch: ShapeBatch, [x, y, z]: Point, scale: number) => {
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
      32,
    ),
    { at, scale, color: '#ecc99c', surface: 'plaster' },
  );
  batch.add(ring(0.328, 0.218, 0.088), { at: [x, y + 0.549 * scale, z], scale, color: '#ffe0b2' });
  batch.add(post(0.231, 0.044, 28), { at: [x, y + 0.524 * scale, z], scale, color: '#503927' });
  const root: Point = [x, y + 0.532 * scale, z];
  const leaf = plantLeaf();
  for (let i = 0; i < 12; i++) {
    const h = (0.48 + 0.29 * (i % 3) + 0.11 * Math.sin(i * 2)) * scale;
    const length = (0.61 - (i % 3) * 0.09) * scale;
    batch.add(leaf, {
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
const addHangingPlant = (batch: ShapeBatch) => {
  const angle = 106;
  const radius = 5.35;
  const root = addPlant(batch, polar(radius, angle, 3.11), 0.56);
  const leaf = plantLeaf();
  for (const [i, spread] of [-1.95, 0, 1.84].entries()) {
    const nodes: Point[] = [root];
    /** 줄기 앞쪽으로 짧은 자루를 뻗고 양옆에 잎을 번갈아 붙입니다. */
    const sprout = (j: number, size: number) => {
      const prev = nodes[nodes.length - 1];
      const side = j % 2 ? -1 : 1;
      const [dx, dy, dz] = polar(0.055, angle - 180 + side * 31, -0.017);
      const tip: Point = [prev[0] + dx, prev[1] + dy, prev[2] + dz];
      rod(batch, prev, tip, 0.008, '#66872b');
      batch.add(leaf, {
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
        polar(radius - (0.419 + 0.013 * i) * reach, angle + spread * reach, root[1] + height),
      );
      if (k === 7 + (i % 2)) sprout(i === 1 ? 0 : 1, 0.146);
    }
    for (let j = 0; j < 5 - i; j++) {
      if (j > 0)
        nodes.push(
          polar(
            4.936 + 0.018 * Math.cos(j + i),
            angle + spread + 0.25 * Math.sin(i + j),
            nodes[nodes.length - 1][1] - 0.152,
          ),
        );
      sprout(j, 0.181 - 0.006 * j);
    }
    batch.add(vineStem(nodes, angle), { color: '#5e7b2a' });
  }
};

/** 윗몰딩과 뒷판의 위쪽 끝을 같은 아치로 구부려 양옆이 튀어나오지 않게 합니다. */
const bendCrown = (positions: number[], minHeight = -Infinity) => {
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 1] < minHeight) continue;
    const t = (Math.atan2(positions[i], positions[i + 2]) / RAD - 115) / 20;
    positions[i + 1] += 0.287 * (1 - t * t);
  }
};

/** 책장은 벽체의 곡률을 그대로 따릅니다. 책을 비운 칸에는 지구본과 아래로 늘어지는 덩굴을 둡니다. */
export const addLabLibrary = (batch: ShapeBatch, floorPlant = batch) => {
  addPlant(floorPlant, [-5.05, 0, 0.65], 1);
  // 폭 40도인 아치를 18등분하면 안쪽 모서리와 원호 사이의 간격이 0.0012 이내입니다.
  const segments = 18;
  const back = lathe(
    [
      [5.866, 3.91, 0.57],
      [5.866, 1.38, 0.81],
    ],
    segments,
    95,
    135,
  );
  bendCrown(back.positions, 3.91);
  batch.add(back, { color: '#713f29', surface: 'wood' });
  for (const a of [95, 135]) {
    batch.add(box(0.172, 4.03, 0.88, 0.032), {
      at: polar(5.5, a, 0),
      turn: [0, a, 0],
      color: '#99532e',
      surface: 'wood',
    });
    for (const [w, depth, y, h] of [
      [0.257, 0.998, 0, 0.244],
      [0.204, 0.934, 0.245, 0.095],
      [0.204, 0.93, 3.57, 0.108],
      [0.242, 0.978, 3.67, 0.18],
      [0.276, 1, 3.85, 0.114],
    ]) {
      batch.add(box(w, h, depth, 0.025), {
        at: polar(5.49, a, y),
        turn: [0, a, 0],
        surface: 'wood',
        color: '#ae653c',
      });
    }
    batch.add(box(0.076, 3.168, 0.025, 0.011), {
      at: polar(5.052, a, 0.37),
      turn: [0, a, 0],
      color: '#b26c41',
      surface: 'wood',
    });
  }
  for (const y of [1.49, 2.27, 3.05, 3.91]) {
    const shelf = lathe(
      [
        [5.89, 0.059, 0.51],
        [5.57, 0.059, 0.7],
        [5.18, 0.059, 1],
        [5.05, 0.059, 1.06],
        [5.031, 0.039],
        [5.031, -0.021, 1.09],
        [5.071, -0.039, 0.87],
        [5.071, -0.084, 0.94],
        [5.098, -0.084, 0.67],
        [5.1, -0.062, 0.79],
        [5.89, -0.062, 0.53],
      ],
      segments,
      95,
      135,
    );
    if (y > 3.9) bendCrown(shelf.positions);
    batch.add(shelf, { at: [0, y, 0], color: '#af6336', surface: 'wood' });
  }
  // 굽도 책장 앞으로 빼서 밝은 마루 틈이 보이지 않게 합니다.
  batch.add(
    lathe(
      [
        [5.13, 1.48],
        [5.13, 0, 0.69],
      ],
      segments,
      95,
      135,
    ),
    { color: '#686e3e', surface: 'plaster' },
  );
  batch.add(ring(5.3, 5.04, 0.17, segments, 95, 135), {
    at: [0, 0.09, 0],
    color: '#545d37',
    surface: 'plaster',
  });
  // 문짝과 장식 테두리도 아래장과 같은 중심을 쓰므로 호를 따라 고르게 들어갑니다.
  for (let i = 0; i < 4; i++) {
    const a = 96 + i * 9.5;
    const b = a + 9.5;
    const face = lathe(
      [
        [5.118, 1.383, 0.65],
        [5.118, 1.26],
        [5.118, 0.275, 0.87],
        [5.118, 0.185, 0.63],
      ],
      5,
      a,
      b,
    );
    batch.add(face, { color: '#757949', surface: 'plaster' });
    for (const y of [0.258, 1.326])
      batch.add(ring(5.15, 5.063, 0.131, 5, a + 0.15, b - 0.15), {
        at: [0, y, 0],
        color: '#79824c',
        surface: 'plaster',
      });
    for (const side of [a + 0.61, b - 0.61])
      batch.add(box(0.083, 1.002, 0.074, 0.011), {
        at: polar(5.1, side, 0.291),
        turn: [0, side, 0],
        color: '#778049',
        surface: 'plaster',
      });
    const knob = i % 2 === 0 ? b - 1.6 : a + 1.6;
    batch.add(post(0.077, 0.036, 18), {
      at: polar(5.104, knob, 1.052),
      turn: [90, knob, 0],
      color: '#895323',
    });
    batch.add(ball(0.057, 8), { at: polar(5.063, knob, 1.052), color: '#e9ae4c' });
  }
  addShelfBooks(batch);
  addHangingPlant(batch);
};
