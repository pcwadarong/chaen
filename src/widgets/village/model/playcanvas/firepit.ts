import { Vec3 } from 'playcanvas';

import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { fieldstone } from '@/widgets/village/model/playcanvas/fieldstone';
import { POLLEN } from '@/widgets/village/model/playcanvas/roadside';
import { heightAt } from '@/widgets/village/model/village-ground';
import { CAMP_LOGS, CAMPFIRE } from '@/widgets/village/model/village-map';
import { scatter } from '@/widgets/village/model/village-rocks';

type Add = ShapeBatch['add'];

const TAU = Math.PI * 2;
const WOOD_LENGTH = 0.63;
const BENCH_RADIUS = SEAT_HEIGHT / 2;

type Point = readonly [x: number, z: number];

/** 양옆에서 같은 거리만큼 물려 껍질과 절단면 사이, 쪼갠 장작의 날에 얇은 면을 냅니다. */
const bevelOutline = (arc: Point[], heart: Point, split: boolean) => {
  const outline = split ? [...arc, heart] : arc;
  const corners: { at: Point; normal: Point; shade: number }[] = [];
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length];
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const width = Math.hypot(dx, dz);
    const cut = i >= arc.length - 1;
    const trim = (split ? 0.012 : 0.019) / width;
    for (const end of [0, 1]) {
      const index = (i + end) % outline.length;
      const edge = outline[index];
      const sharp = index === 0 || index >= arc.length - 1;
      if (!sharp && end) continue;
      const t = sharp ? (end ? 1 - trim : trim) : end;
      corners.push({
        at: [a[0] + t * dx, a[1] + t * dz],
        normal: cut ? [-dz / width, dx / width] : [edge[0] - heart[0], edge[1] - heart[1]],
        shade: cut ? 1 : 0.51 + 0.13 * scatter(index, 32),
      });
    }
  }
  // 첫 점을 옮겨 둥근 껍질의 양쪽 끝에서 잘린 면까지 차례로 잇습니다.
  corners.unshift(corners.pop()!);
  return corners;
};

/** 안팎의 나이테는 비슷한 방향으로 자라되, 둘레를 따라 폭과 농도가 달라집니다. */
const growthRing = (radius: number, shade: number, angle: number, phase: number) => {
  const inner = radius < 0.45;
  const bend = 0.036 * Math.sin(2 * angle + phase) + 0.023 * Math.sin(3 * angle - phase);
  const strength = Math.sin(angle + phase + (inner ? 0 : 2.4));
  const width = (radius - (inner ? 0.26 : 0.58)) * 0.38 * strength;
  return [radius + bend + width + 0.032 * strength, shade - (1 - shade) * 0.6 * strength];
};

/** 한쪽은 둥근 껍질, 나머지는 도끼나 톱이 지나간 평평한 면입니다. 길이 방향은 로컬 Y입니다. */
const timber = (arc: Point[], length: number, heart: Point, split: boolean) => {
  const half = length / 2;
  const outline = bevelOutline(arc, split ? heart : [0.012, 0], split);
  const bark = {
    positions: [] as number[],
    normals: [] as number[],
    indices: [] as number[],
    shades: [] as number[],
    wrap: [] as number[],
  };
  const bevel = split ? 0.012 : 0.025;
  const span = 1 - bevel / half;
  // 넓은 벤치 단면에는 1/4원 중간점을 두고 작은 장작은 사선 한 면만 남깁니다.
  const mid = span + (1 - span) * Math.SQRT1_2;
  const coalLine = 0.2;
  const shoulder = 0.58;
  const rows = split
    ? [-1, -span, -0.23, coalLine, shoulder, span, 1]
    : [-1, -mid, -span, -0.55, 0, 0.65, span, mid, 1];
  /** 벤치의 휨과 굵기 차이를 유지하면서 양 끝 단면만 안으로 좁힙니다. */
  const point = ([x, z]: Point, t: number): Point => {
    const inset = Math.abs(t) === 1 ? 1 : Math.abs(t) === mid ? 1 - Math.SQRT1_2 : 0;
    const scale = 1 - inset * (split ? 0.13 : bevel / BENCH_RADIUS);
    const wide = split ? x : x * (1 + 0.095 * t) + 0.034 * (1 - t * t);
    return [wide * scale, z * scale];
  };
  const heat = {
    positions: [] as number[],
    normals: [] as number[],
    indices: [] as number[],
    shades: [] as number[],
  };
  /** 베벨을 나눈 두 삼각형 중 하나만 발광 묶음으로 옮겨 위아래로 가늘어지는 불씨를 냅니다. */
  const addGlowingEdge = (a: number, b: number, lower: boolean, grain: number) => {
    const start = heat.shades.length;
    const hot = lower ? [a, b - 1, b] : [a - 1, b - 1, a];
    if (lower) bark.indices.push(a - 1, b - 1, a);
    else bark.indices.push(a, b - 1, b);
    for (const vertex of hot) {
      const offset = vertex * 3;
      heat.positions.push(...bark.positions.slice(offset, offset + 3));
      heat.normals.push(...bark.normals.slice(offset, offset + 3));
    }
    const glow = 0.59 + grain * 0.49;
    heat.shades.push(glow, lower ? 0.15 : glow, lower ? glow : 0.15);
    heat.indices.push(start, start + 1, start + 2);
  };
  let across = 0;
  // 결이 감기는 이음새에서만 점을 복제합니다.
  for (let i = 0; i <= outline.length; i++) {
    const {
      at,
      normal: [nx, nz],
      shade,
    } = outline[i % outline.length];
    const magnitude = Math.hypot(nx, nz);
    const grain = split ? scatter(i % outline.length, Math.round(heart[0] * 100)) : 0;
    let isBevel = false;
    if (i) {
      const prev = outline[i - 1].at;
      const width = Math.hypot(at[0] - prev[0], at[1] - prev[1]);
      isBevel = split && width < 0.03;
      across += width;
    }
    for (const [row, along] of rows.entries()) {
      // 겉껍질이 타들어간 경계가 장작 둘레에서 일직선으로 맞지 않게 합니다.
      const t =
        split && Math.abs(along) < span
          ? coalLine + (along - coalLine) * (0.73 + grain * 0.46) + (grain - 0.5) * 0.3
          : along;
      const [x, z] = point(at, t);
      const rim = Math.abs(t) > span;
      bark.positions.push(x, t * half, z);
      bark.wrap.push(across, (t + 1) * half);
      const tilt = Math.abs(t) === 1 ? 3.5 : rim ? 1 : 0;
      bark.normals.push(nx / magnitude, Math.sign(t) * tilt, nz / magnitude);
      // 장작의 로컬 -Z는 불길, +Y는 장작의 위 끝을 향합니다.
      const burn = Math.min(
        1,
        Math.max(0, 0.72 + (t - coalLine) * 0.51 - z * 2.5 + (grain - 0.5) * 0.29),
      );
      bark.shades.push(split ? shade * (1 - 0.77 * burn) : shade);
      if (i && row) {
        const b = bark.shades.length - 1,
          a = b - rows.length;
        if (isBevel && (along === coalLine || along === shoulder)) {
          addGlowingEdge(a, b, along === coalLine, grain);
        } else bark.indices.push(a - 1, b - 1, a, a, b - 1, b);
      }
    }
  }

  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [];
  // 쪼갠 단면에는 부채꼴 나이테만, 벤치 단면에는 바깥 껍질까지 두릅니다.
  const rings = split
    ? [
        [0.4, 1],
        [0.49, 0.71],
        [0.57, 1],
      ]
    : [
        [0.2, 0.94],
        [0.26, 0.78],
        [0.33, 1],
        [0.52, 0.96],
        [0.58, 0.8],
        [0.64, 1],
      ];
  rings.push([0.83, 1], [0.88, 0.49], [1, 0.42]);
  // 쪼갠 장작은 뾰족한 꼭짓점 대신 날을 깎은 짧은 선에서 나이테가 퍼집니다.
  const edgeCount = split ? outline.length - 2 : outline.length;
  for (const side of [-1, 1]) {
    const center = shades.length;
    const phase = (heart[0] > 0 ? 1.4 : 4.1) + side * 0.52;
    const left = split ? point(outline[edgeCount + 1].at, side) : heart;
    const right = split ? point(outline[edgeCount].at, side) : heart;
    for (const [x, z] of split ? [left, right] : [heart]) {
      positions.push(x, side * half, z);
      normals.push(0, side, 0);
      shades.push(split && side > 0 ? 0.42 : 0.72);
    }
    /** 뒤쪽 단면은 감는 순서도 반대로 둡니다. */
    const face = (a: number, b: number, c: number) => {
      if (side > 0) indices.push(a, b, c);
      else indices.push(a, c, b);
    };
    for (const [scale, shade] of rings) {
      const start = shades.length;
      for (let i = 0; i < edgeCount; i++) {
        const [x, z] = point(outline[i].at, side);
        const u = i / (edgeCount - 1);
        const cx = left[0] + u * (right[0] - left[0]),
          cz = left[1] + u * (right[1] - left[1]);
        let radius = scale,
          tone = shade;
        let dx = x - cx,
          dz = z - cz;
        if (!split && scale < 0.8) {
          // 좌판을 자른 평평한 선이 안쪽 나이테까지 반복되지 않도록 각도를 고르게 나눕니다.
          const angle = TAU * ((i + 0.5) / edgeCount - 0.5);
          [radius, tone] = growthRing(scale, shade, angle, phase);
          dx = 0.7 * Math.sin(angle) * (BENCH_RADIUS - bevel) * (1 + 0.095 * side) + 0.3 * dx;
          dz = 0.7 * Math.cos(angle) * (BENCH_RADIUS - bevel) + 0.3 * dz;
        }
        positions.push(cx + dx * radius, side * half, cz + dz * radius);
        normals.push(0, side, 0);
        // 불꽃 속에 잠긴 윗단면은 나이테가 비쳐 보일 정도로만 그을립니다.
        shades.push(split && side > 0 ? tone * (0.64 + 2.2 * z) : tone);
        if (split && i === edgeCount - 1) continue;
        const a = start + i,
          b = start + ((i + 1) % edgeCount);
        if (start === center + (split ? 2 : 1)) {
          face(center, a, b);
          if (split && i === edgeCount - 2) face(center, b, center + 1);
        } else {
          face(a - edgeCount, a, b - edgeCount);
          face(b - edgeCount, a, b);
        }
      }
    }
  }
  return { bark, heat, ends: { positions, normals, indices, shades } };
};

/** 윗부분을 평평하게 잘라낸 통나무입니다. 둥근 면은 껍질을 따라 울퉁불퉁합니다. */
const benchOutline = Array.from({ length: 11 }, (_, i): Point => {
  const a = ((i - 5) * Math.PI) / 6;
  const r = BENCH_RADIUS * (1 + 0.1 * scatter(i, 21));
  return [Math.sin(a) * r, i === 0 || i === 10 ? -BENCH_RADIUS : Math.cos(a) * BENCH_RADIUS];
});

const benches = CAMP_LOGS.map((_, i) =>
  timber(benchOutline, 1.65, i ? [-0.036, 0.009] : [0.034, -0.008], false),
);

/** 도끼로 쪼개어 껍질이 1/4 정도 남은 장작입니다. 돌려 놓아 서로 다른 면이 보이게 합니다. */
const splitWood = (roll: number) => {
  const angle = (roll * Math.PI) / 180;
  const heart: Point = [-0.089 * Math.sin(angle), -0.089 * Math.cos(angle)];
  return timber(
    Array.from({ length: 5 }, (_, i): Point => {
      const a = angle + (i - 2) * 0.39;
      const r = [0.16, 0.167, 0.17, 0.165, 0.155][i];
      return [heart[0] + r * Math.sin(a), heart[1] + r * Math.cos(a)];
    }),
    WOOD_LENGTH,
    heart,
    true,
  );
};

const firewood = [65, -48, 103, -32].map(splitWood);

/** 가지 밑동과 껍질, 좁게 깎은 절단면을 잇고 통나무 속에 묻힌 밑면은 비웁니다. */
const createBranch = () => {
  const positions = [0, 0.0625, 0];
  const normals = [0, 1, 0];
  const shades = [0.76];
  const wrap = [0, 0];
  const indices: number[] = [];
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const angle = (TAU * i) / sides;
    const x = Math.sin(angle),
      z = Math.cos(angle);
    // 단면과 껍질은 모서리의 위치와 조명만 공유합니다. 껍질은 둘레 절반에서 되접습니다.
    const across = (Math.min(i, sides - i) * TAU * 0.076) / sides;
    wrap.push(0.051 * z, 0.051 * x, across, 0.13, across, 0.116, across, 0);
    positions.push(
      0.051 * x,
      0.0625,
      0.051 * z,
      0.051 * x,
      0.0625,
      0.051 * z,
      0.064 * x,
      0.051,
      0.064 * z,
      0.1 * x,
      -0.0625,
      0.1 * z,
    );
    normals.push(0, 1, 0, 0, 1, 0, x, 0.42, z, x, 0.3, z);
    shades.push(0.96, 0.96, 0.54, 0.46);
    const a = 1 + 4 * i,
      b = 1 + 4 * ((i + 1) % sides);
    indices.push(0, a, b);
    for (const offset of [1, 2]) {
      const u = a + offset,
        v = b + offset;
      indices.push(u, u + 1, v, v, u + 1, v + 1);
    }
  }
  return { positions, normals, indices, shades, wrap, openWrap: true };
};

const branch = createBranch();

/** 아래쪽은 숯에 대고 위쪽은 옆 장작에 기대어 중앙에 불꽃 자리를 둡니다. */
const stackWood = (add: Add, light: Add, floor: number) => {
  const { x, z } = CAMPFIRE;
  const lean = [53, 58, 52, 55];
  for (const [i, pitch] of lean.entries()) {
    const turn = 22 + i * 90;
    const angle = (turn * Math.PI) / 180;
    const tilt = (pitch * Math.PI) / 180;
    const along = 0.423 - (WOOD_LENGTH / 2) * Math.sin(tilt);
    const side = 0.143;
    const up = 0.084 + (WOOD_LENGTH / 2) * Math.cos(tilt);
    const place = {
      at: [
        x + along * Math.sin(angle) + side * Math.cos(angle),
        floor + up,
        z + along * Math.cos(angle) - side * Math.sin(angle),
      ],
      turn: [-pitch, turn, 0],
      finish: 'rawWood',
    } as const;
    add(firewood[i].bark, { ...place, color: i % 2 ? '#e39851' : '#da8747', surface: 'wood' });
    add(firewood[i].ends, { ...place, color: '#ffbb72' });
    light(firewood[i].heat, { at: place.at, turn: place.turn, color: '#ff4912' });
  }
};

/** 숯 조각마다 깨진 단면의 기울기와 모서리를 달리하고 땅속 밑면은 비웁니다. */
const charcoal = (seed: number) => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [];
  const sides = 4 + (seed % 3);
  const slope = 0.87 * (scatter(seed, 21) - 0.5);
  const scale = 0.49 + 0.26 * scatter(seed, 32);
  const ring = Array.from({ length: sides }, (_, i) => {
    const angle = (TAU * (i + 0.28 * scatter(i, seed + 26))) / sides;
    const radius = 0.8 + 0.32 * scatter(i, seed + 13);
    const x = Math.sin(angle) * radius,
      z = Math.cos(angle) * radius;
    return {
      base: new Vec3(x, 0, z),
      top: new Vec3(x * scale + 0.12, 0.81 + slope * x, z * scale - 0.1),
    };
  });
  /** 면마다 법선을 끊어 각을 살리고 위쪽은 재가 붙은 듯 밝힙니다. */
  const facet = (points: Vec3[], shade: number) => {
    const [a, b, c] = points;
    const normal = new Vec3().cross(b.clone().sub(a), c.clone().sub(a)).normalize();
    const start = shades.length;
    for (const p of points) {
      positions.push(p.x, p.y, p.z);
      normals.push(normal.x, normal.y, normal.z);
      shades.push(p.y === 0 ? 0.56 : shade * (0.85 + 0.37 * scatter(p.x, seed)));
    }
    for (let j = 2; j < points.length; j++) indices.push(start, start + j - 1, start + j);
  };
  facet(
    ring.map(({ top }) => top),
    1.12 + 0.32 * scatter(seed, 2),
  );
  ring.forEach(({ base, top }, i) => {
    const next = ring[(i + 1) % sides];
    facet([base, next.base, next.top, top], 0.72 + 0.34 * scatter(i, seed));
  });
  return { positions, normals, shades, indices };
};

/** 숯 사이로만 불씨가 보이도록 장작 밑에 낮게 깝니다. */
const addCoals = (add: Add, light: Add, floor: number) => {
  const { x, z } = CAMPFIRE;
  // 바깥으로 갈수록 타고 남은 재가 많고 한가운데만 환합니다.
  const shades = POLLEN.shades.map((_, i) => 0.08 + 1.62 * POLLEN.positions[3 * i + 1] ** 2);
  light({ ...POLLEN, shades }, { at: [x, floor, z], scale: [0.52, 0.047, 0.52], color: '#ff4e0d' });
  for (let i = 0; i < 20; i++) {
    const distance = i < 5 ? 0.125 : 0.345 + 0.045 * (scatter(i, 4) - 0.5);
    const angle = (i * TAU) / (i < 5 ? 5 : 15);
    add(charcoal(i), {
      at: [x + Math.sin(angle) * distance, floor, z + Math.cos(angle) * distance],
      scale: [
        0.092 + scatter(i, 1) * 0.048,
        0.066 + scatter(i, 2) * 0.069,
        0.115 + scatter(i, 3) * 0.066,
      ],
      turn: [0, (angle * 180) / Math.PI + 56 * (scatter(i, 17) - 0.5), 0],
      color: ['#3d302e', '#502a21', '#30292b'][i % 3],
      surface: 'stone',
    });
  }
};

/** 강가와 같은 돌을 낮게 묻어 화덕을 두릅니다. 평탄한 공터 아래로 완전히 들어간 삼각형은 버립니다. */
export const addFirepit = (add: Add, light: Add) => {
  const { x, z, radius } = CAMPFIRE;
  const floor = heightAt(x, z);
  const rise = 0.027;
  const count = 9;
  const colors = ['#b49d8c', '#97877c', '#cab39d', '#a49387'];
  for (let i = 0; i < count; i++) {
    const angle = (i * TAU) / count;
    const stone = fieldstone(i);
    const height = 0.172 + scatter(i, 5) * 0.075;
    const indices: number[] = [];
    /** 이 점이 공터 위에 드러나는지 확인합니다. */
    const exposed = (index: number) => stone.positions[3 * index + 1] * height + rise > 0;
    for (let j = 0; j < stone.indices.length; j += 3) {
      const a = stone.indices[j],
        b = stone.indices[j + 1],
        c = stone.indices[j + 2];
      if (exposed(a) || exposed(b) || exposed(c)) indices.push(a, b, c);
    }
    // 돌의 로컬 -Z만 화덕을 향합니다. 강가와 공유하는 원본의 밝기는 유지합니다.
    const soot = 0.61 + scatter(i, 12) * 0.23;
    const shades = stone.shades?.map((shade, index) => {
      const inward = Math.max(0, -stone.positions[index * 3 + 2]);
      return shade * (1 - soot * inward);
    });
    add(
      { ...stone, indices, shades },
      {
        at: [
          x + (radius - 0.21) * Math.sin(angle),
          floor + rise,
          z + (radius - 0.21) * Math.cos(angle),
        ],
        turn: [0, (i * 360) / count, 0],
        scale: [0.324, height, 0.222],
        color: colors[i % colors.length],
        surface: 'stone',
      },
    );
  }
  addCoals(add, light, floor);
  stackWood(add, light, floor);
  for (const [i, log] of CAMP_LOGS.entries()) {
    const y = heightAt(log.x, log.z) + BENCH_RADIUS;
    const place = {
      at: [log.x, y, log.z],
      turn: [90, log.turn + 90, 0],
      finish: 'rawWood',
    } as const;
    const bench = benches[i];
    add(bench.bark, { ...place, color: '#ec924d', surface: 'wood' });
    add(bench.ends, { ...place, color: '#ffb369' });
    // 앉는 면 아래 한쪽에 잘려 나간 가지의 밑동을 남깁니다.
    const angle = (log.turn * Math.PI) / 180;
    const along = i ? -0.46 : 0.47;
    const at = [
      log.x + along * Math.cos(angle) + 0.198 * Math.sin(angle),
      y + 0.076,
      log.z - along * Math.sin(angle) + 0.198 * Math.cos(angle),
    ] as const;
    add(branch, {
      at,
      grainAxis: 'y',
      turn: [54, log.turn + (i ? -22 : 25), 0],
      color: '#ffad65',
      finish: 'rawWood',
      surface: 'wood',
    });
  }
};
