import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { lathe } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, box, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { fieldstone } from '@/widgets/village/model/playcanvas/fieldstone';
import { GARDEN_LEAF } from '@/widgets/village/model/playcanvas/garden-leaf';
import { addFlowerTub, addSketchTable } from '@/widgets/village/model/playcanvas/plaza-furniture';
import { addCattail } from '@/widgets/village/model/playcanvas/riverside';
import {
  addFallenLeaves,
  POLLEN,
  SHRUB,
  WILDFLOWER,
} from '@/widgets/village/model/playcanvas/roadside';
import { DISTANT_CROWN } from '@/widgets/village/model/playcanvas/tree-crown';
import { addWaterLilies } from '@/widgets/village/model/playcanvas/water-lily';
import {
  type Bridge,
  deckAt,
  fromBridge,
  VILLAGE_BRIDGES,
} from '@/widgets/village/model/village-bridges';
import { heightAt } from '@/widgets/village/model/village-ground';
import {
  FLOWER_BEDS,
  FLOWER_TUBS,
  GALLERY_RAILS,
  LEDGE_DEPTH,
  LEDGE_STAIRS,
  VILLAGE_BENCHES,
  VILLAGE_BOUNDS,
  VILLAGE_LEDGES,
  VILLAGE_TREES,
} from '@/widgets/village/model/village-map';
import { isMeadow, MEADOW_ROCKS } from '@/widgets/village/model/village-meadow';
import { type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import {
  besideRiver,
  CATTAILS,
  RIVER_ROCKS,
  RIVERSIDE,
  scatter,
} from '@/widgets/village/model/village-rocks';
import type { VillageSeason } from '@/widgets/village/model/village-season';

type Add = ShapeBatch['add'];

const PLANK = { depth: 0.36, gap: 0.05 } as const;
const PLANK_COLORS = ['#cf9253', '#d99e60', '#c4854a'];
const RAIL = '#9a6238';
const STONES = ['#bdb5a6', '#aaa69f', '#cbbfa8'];
/** 단 위에 얹은 돌과 계단입니다. */
const CAPS = ['#e2d2b0', '#d8c5a0', '#eadcbd'];
const PETALS = ['#f7d76b', '#f4a6b4', '#fdf6ea'];

/** 널을 이어 둥글게 놓은 다리입니다. 널의 높이는 발이 닿는 높이와 같은 식에서 나옵니다. */
const addBridge = (add: Add, bridge: Bridge) => {
  const { halfLength, halfWidth, turn } = bridge;
  const count = Math.round((halfLength * 2) / PLANK.depth);
  const spacing = (halfLength * 2) / count;
  /** 다리 위의 자리를 땅의 자리로 바꿉니다. */
  const at = (along: number, side: number, up: number) => {
    const { x, z } = fromBridge(bridge, { along, side });

    return [x, deckAt(bridge, along) + up, z] as const;
  };
  /** 그 자리에서 다리가 기운 각도(°)입니다. */
  const tiltAt = (along: number) =>
    (-Math.atan2(deckAt(bridge, along + 0.1) - deckAt(bridge, along - 0.1), 0.2) * 180) / Math.PI;

  const plank = box(halfWidth * 2 + 0.3, 0.12, spacing - PLANK.gap / 2, 0.023);
  // 땅이 옆으로 기울어도 다리 끝이 떠 보이지 않게, 양 끝의 널은 땅속까지 내려갑니다.
  const sill = box(halfWidth * 2 + 0.3, 0.6, spacing + PLANK.gap);
  const beam = box(0.16, 0.2, spacing + 0.04);
  for (let index = 0; index < count; index += 1) {
    const along = -halfLength + spacing * (index + 0.5);
    const rotation = [tiltAt(along), turn, 0] as const;
    const isEnd = index === 0 || index === count - 1;
    // 상자는 아랫면을 축으로 기울어집니다. 두꺼운 끝 널도 윗면을 기준으로 맞춰 틈을 막습니다.
    const tilt = (rotation[0] * Math.PI) / 180;
    const thickness = isEnd ? 0.6 : 0.12;
    const base = fromBridge(bridge, { along: along - thickness * Math.sin(tilt), side: 0 });
    add(isEnd ? sill : plank, {
      at: [base.x, deckAt(bridge, along) + 0.02 - thickness * Math.cos(tilt), base.z],
      color: PLANK_COLORS[index % PLANK_COLORS.length],
      surface: 'wood',
      turn: rotation,
    });
    [-1, 1].forEach(edge => {
      add(beam, {
        at: at(along, edge * halfWidth, -0.28),
        color: RAIL,
        surface: 'wood',
        turn: rotation,
      });
    });
  }

  // 난간은 기둥 다섯 개를 잇고 이음새를 두 줄의 새끼줄로 감습니다.
  const span = (halfLength - 0.12) / 2;
  // 같은 둘레에서 기둥과 마개를 잇습니다. 강에서 보이는 밑면만 막고 접합면은 비웁니다.
  const radius = 0.102,
    sides = 10,
    capHeight = 0.0808;
  const upright = lathe(
    [
      [0, -0.5],
      [radius, -0.5],
      [radius, 0.5],
    ],
    sides,
  );
  const cap = lathe(
    [
      [radius, 0],
      [radius * Math.sqrt(0.75), capHeight * 0.5],
      [radius * 0.5, capHeight * Math.sqrt(0.75)],
      [0, capHeight],
    ],
    sides,
  );
  // 타원체 표면의 법선으로 빛을 잇고 극점에서도 결은 옆면을 따라 올립니다.
  const capNormals = cap.positions.map((v, i) => (i % 3 === 1 ? v * (radius / capHeight) ** 2 : v));
  const rounded = { ...cap, normals: capNormals, uvNormals: cap.normals };
  const binding = post(0.119, 0.045, 10);
  for (const side of [-halfWidth - 0.08, halfWidth + 0.08]) {
    for (let index = -2; index <= 2; index += 1) {
      const along = index * span;
      add(upright, { at: at(along, side, 0.26), color: RAIL, surface: 'wood' });
      add(rounded, {
        at: at(along, side, 0.76),
        surface: 'wood',
        grainAxis: 'y',
        color: '#bd7944',
      });
      add(binding, {
        at: at(along, side, 0.59),
        finish: 'cloth',
        color: '#e6bb7e',
        turn: [8, turn, 0],
      });
      add(binding, {
        at: at(along, side, 0.67),
        finish: 'cloth',
        color: '#ffdc9c',
        turn: [-10, turn, 0],
      });
      if (index === 2) continue;

      // 난간의 양 끝이 바로 옆 기둥의 매듭에 닿도록 실제 높이 차로 기울입니다.
      const start = deckAt(bridge, along);
      const rise = deckAt(bridge, along + span) - start;
      const middle = fromBridge(bridge, { along: along + span / 2, side });
      add(post(0.061, Math.hypot(span, rise), 8), {
        at: [middle.x, start + rise / 2 + 0.63, middle.z],
        color: '#d49c61',
        surface: 'wood',
        turn: [(Math.atan2(span, rise) * 180) / Math.PI, turn, 0],
      });
    }
  }
};

/** 꿀빛 널과 짙은 초록색 주철 다리를 황동 못으로 고정한 긴 의자입니다. */
const addBench = (add: Add, { turn, x, z }: Spot & { turn: number }) => {
  const angle = (turn * Math.PI) / 180;
  const ground = heightAt(x, z);
  const at = (side: number, up: number, front: number) =>
    [
      x + side * Math.cos(angle) + front * Math.sin(angle),
      ground + up,
      z - side * Math.sin(angle) + front * Math.cos(angle),
    ] as const;

  const iron = '#34533d';
  const brass = '#ffcf65';
  const pin = post(0.023, 0.012, 8);
  const slat = box(1.5, 0.08, 0.165, 0.024);
  const sides = [-0.62, 0.62];
  for (const front of [-0.178, 0, 0.178]) {
    add(slat, {
      at: at(0, SEAT_HEIGHT - 0.08, front),
      color: front === 0 ? '#e9a65c' : '#dc914b',
      surface: 'wood',
      turn: [0, turn, 0],
    });
    for (const side of sides)
      add(pin, { at: at(side, SEAT_HEIGHT, front), finish: 'brass', color: brass });
  }
  add(box(1.5, 0.29, 0.083, 0.024), {
    at: at(0, 0.58, -0.218),
    color: '#e39b50',
    surface: 'wood',
    turn: [-12, turn, 0],
  });

  // 옆에서 본 앞발부터 좌판 아래까지의 곡선을 뒷발에도 대칭으로 씁니다.
  const leg = [
    [0.257, 0.028],
    [0.21, 0.055],
    [0.185, 0.19],
    [0.166, 0.271],
    [0.112, 0.323],
    [0, 0.346],
  ];
  const bar = post(0.041, 1, 8);
  const foot = ball(0.053, 4);
  for (const side of sides) {
    for (const sign of [-1, 1]) {
      add(foot, { at: at(side, 0.027, sign * leg[0][0]), finish: 'iron', color: iron });
      for (let index = 1; index < leg.length; index += 1) {
        const [from, low] = leg[index - 1];
        const [to, high] = leg[index];
        add(bar, {
          at: at(side, (low + high) / 2, (sign * (from + to)) / 2),
          finish: 'iron',
          color: iron,
          scale: [1, Math.hypot(to - from, high - low) + 0.037, 1],
          turn: [(Math.atan2(sign * (to - from), high - low) * 180) / Math.PI, turn, 0],
        });
      }
    }
    add(box(0.094, 0.071, 0.51), {
      at: at(side, 0.32, 0),
      finish: 'iron',
      color: iron,
      turn: [0, turn, 0],
    });
    add(bar, {
      at: at(side, 0.58, -0.29),
      finish: 'iron',
      color: iron,
      scale: [1, 0.53, 1],
      turn: [-12, turn, 0],
    });
    add(foot, { at: at(side, 0.83, -0.343), finish: 'iron', color: iron });
    add(pin, { at: at(side, 0.73, -0.207), finish: 'brass', color: brass, turn: [78, turn, 0] });
  }
};

/** 꽃술과 꽃잎은 중심과 회전축을 공유해 어느 방향으로 기울어도 서로 붙어 있습니다. */
const bloom = (
  add: Add,
  x: number,
  y: number,
  z: number,
  color: string,
  tilt: number,
  scale: number,
  yaw = 0,
) => {
  const turn = [tilt, yaw, 0] as const;
  const radius = 0.037 * scale;
  add(WILDFLOWER, { at: [x, y, z], color, scale: 0.112 * scale, turn });
  add(POLLEN, { at: [x, y, z], color: '#ffbe43', scale: [radius, radius * 0.91, radius], turn });
};

const LEAF_COLORS = ['#639138', '#9cbc40', '#89ad3b'];

/** 뿌리 한 점에서 긴 잎과 짧은 잎이 서로 다른 각도로 벌어집니다. */
const sprig = (add: Add, x: number, y: number, z: number, seed: number, size: number) => {
  for (let i = 0; i < 4; i += 1) {
    const angle = i * 101 + scatter(seed, 17) * 360;
    const reach = size * (1.06 + scatter(seed + i, 25) * 0.49);
    add(GARDEN_LEAF, {
      finish: 'leaf',
      at: [x, y - 0.009, z],
      color: LEAF_COLORS[i % LEAF_COLORS.length],
      scale: [reach * 1.19, reach, reach],
      turn: [i < 3 ? 8 : -19, angle, 0],
    });
  }
};

/** 벤치 옆 화분은 바깥 잎이 나무통 위를 덮고 안쪽 잎이 꽃대 사이로 올라옵니다. */
const addBenchLeaves = (add: Add, { x, z }: Spot, base: number, seed: number) => {
  for (let i = 0; i < 33; i++) {
    const outer = i < 16;
    const angle = i * 2.4 + seed;
    const radius = outer ? 0.154 : 0.042;
    const length = (outer ? 0.295 : 0.243) * (0.89 + scatter(i, seed + 91) * 0.25);
    const pitch = (outer ? 8 : -18) + scatter(i, seed + 96) * 13;
    add(GARDEN_LEAF, {
      finish: 'leaf',
      at: [x + Math.sin(angle) * radius, base - 0.006, z + Math.cos(angle) * radius],
      color: LEAF_COLORS[(i + seed) % LEAF_COLORS.length],
      scale: length,
      turn: [pitch, (angle * 180) / Math.PI, 0],
    });
  }
};

/** 통 가장자리에는 잎을 늘어뜨리고 한가운데로 갈수록 꽃대가 높아집니다. */
const addPlanters = (add: Add) => {
  const stem = post(0.009, 1, 4);
  FLOWER_TUBS.forEach((tub, group) => {
    const base = addFlowerTub(add, tub);
    if (tub.byBench) addBenchLeaves(add, tub, base, group);
    for (let i = 0; i < 15; i++) {
      const angle = group + i * 2.4;
      const r = 0.077 * Math.sqrt(i);
      const x = tub.x + Math.sin(angle) * r;
      const z = tub.z + Math.cos(angle) * r;
      const height = 0.305 - r * 0.39 + scatter(group, i) * 0.075;
      if (!tub.byBench) sprig(add, x, base - 0.01, z, i + group, 0.19);
      add(stem, {
        at: [x, base + height * 0.5, z],
        scale: [1, height, 1],
        finish: 'leaf',
        color: '#668639',
      });
      bloom(
        add,
        x,
        base + height,
        z,
        i % 3 === 0 ? '#fff5db' : ['#ff9369', '#ffcd4a', '#f88794'][group % 3],
        20 + scatter(i, group) * 36,
        0.69 + scatter(i, 3) * 0.3,
      );
    }
  });
};

/** 강가의 돌과 부들, 수면을 따라 간격을 둔 연잎입니다. */
const addRiverside = (add: Add) => {
  for (const { index, isBank, level, size, x, z } of RIVER_ROCKS) {
    // 수면 밖으로 드러난 둑에서도 돌이 뜨지 않게 바닥과 수면 사이에 중심을 잡습니다.
    const floor = heightAt(x, z);
    const depth = Math.max(0, level - floor);
    const height = Math.max(size * (0.85 + scatter(index, 14) * 0.4), depth + size * 0.24);
    const placement = {
      at: [x, Math.min(level + size * 0.1, floor + height * 0.34), z],
      color: STONES[index % STONES.length],
      surface: 'stone',
      scale: [size * 1.3, height, size],
      turn: [0, scatter(index, 5) * 180, 0],
    } as const;
    add(fieldstone(index, isBank), placement);
  }
  for (const point of RIVERSIDE) {
    const { index } = point;
    const side = scatter(index, 14) > 0.5 ? 1 : -1;
    const bank = besideRiver(point, side * (VILLAGE_RIVER.halfWidth + 0.72));
    const bankY = heightAt(bank.x, bank.z);
    sprig(add, bank.x, bankY - 0.06, bank.z, index, 0.23);
    if (index % 2) {
      add(fieldstone(index + 3, true), {
        at: [bank.x + 0.19, heightAt(bank.x + 0.19, bank.z) - 0.07, bank.z],
        color: STONES[index % 3],
        surface: 'stone',
        scale: [0.29, 0.17, 0.23],
      });
    }
    if (index % 3 === 1) addWaterLilies(add, point, side);
  }
  CATTAILS.forEach(plant => addCattail(add, plant));
};

/** 계단 한 칸과 문 앞 참에 붉은 카펫을 깝니다. 금색 선까지 각 단의 앞면을 감싸도록 합니다. */
const addRunner = (add: Add, top: number, z: number, depth: number, rise: number) => {
  const { x } = LEDGE_STAIRS;
  add(box(2.22, rise + 0.018, depth + 0.06, 0.008), {
    at: [x, top - rise, z],
    finish: 'cloth',
    color: '#b83224',
  });
  for (const side of [-1, 1]) {
    add(box(0.055, rise + 0.024, depth + 0.072, 0.004), {
      at: [x + side, top - rise, z],
      finish: 'cloth',
      color: '#efb352',
    });
  }
};

/** 돌을 두 줄로 쌓고 넓은 돌을 얹은 단과, 가운데의 돌계단입니다. */
const addLedge = (add: Add, ledge: (typeof VILLAGE_LEDGES)[number], key: number) => {
  const { base, front, halfX, top, x } = ledge;
  const cap = 0.16;
  const rows = 2;
  const rowHeight = (top - cap - base) / rows;
  for (let row = 0; row < rows + 1; row += 1) {
    const isCap = row === rows;
    // 줄마다 돌의 폭이 달라 세로 틈이 이어지지 않습니다.
    let from = -halfX;
    for (let index = 0; from < halfX - 0.01; index += 1) {
      const seed = key * 97 + row * 41 + index;
      const wide = (isCap ? 0.9 : 0.55) + scatter(seed, 11) * 0.5;
      const to = halfX - from - wide < 0.4 ? halfX : from + wide;
      const depth = isCap ? LEDGE_DEPTH : LEDGE_DEPTH - 0.12 - scatter(seed, 12) * 0.07;
      add(box(to - from - 0.03, isCap ? cap : rowHeight - 0.02 + (row === 0 ? 0.4 : 0), depth), {
        at: [
          x + (from + to) / 2,
          isCap ? top - cap : base + row * rowHeight - (row === 0 ? 0.4 : 0),
          front - LEDGE_DEPTH + depth / 2,
        ],
        color: (isCap ? CAPS : STONES)[Math.floor(scatter(seed, 13) * 3)],
        surface: 'stone',
      });
      from = to;
    }
  }

  const { landing, stairHalfWidth: halfWidth } = ledge;
  const { run, x: stairX } = LEDGE_STAIRS;
  if (landing) {
    // 위쪽 단 끝에서 양문 안쪽까지 잇습니다. 문턱에서 카펫이 끊기지 않습니다.
    const { depth } = landing;
    const z = front - depth / 2;
    add(box(landing.halfWidth * 2, 0.15, depth), {
      at: [stairX, top - 0.14, z],
      color: CAPS[2],
      surface: 'stone',
    });
    addRunner(add, top + 0.01, z, depth, 0.14);
  }
  const edge = landing ? 0.3 : 0;
  const steps = landing ? 6 : 4;
  for (let step = 0; step < steps; step += 1) {
    const tall = ((top - base) * (step + 0.7)) / steps;
    const depth = run / steps;
    const z = front + run - depth * (step + 0.5);
    if (landing) {
      addRunner(add, base + tall, z, depth, (top - base) / steps);
      for (const side of [-1, 1]) {
        add(box(edge, tall + 0.35, depth + 0.04), {
          at: [stairX + side * (halfWidth - edge / 2), base - 0.3, z],
          color: CAPS[2],
          surface: 'stone',
        });
      }
    }
    add(box((halfWidth - edge) * 2, tall + 0.3, depth + 0.04), {
      at: [stairX, base - 0.3, z],
      color: CAPS[step % CAPS.length],
      surface: 'stone',
    });
  }
};

/** 위 계단 양옆에 경사를 따르는 돌 난간과 구형 등을 세우고, 바깥 화단에 낮은 관목을 심습니다. */
const addGalleryRails = (add: Add, glow: Add, season: VillageSeason) => {
  for (const { x, z, halfX, side, ledge } of GALLERY_RAILS) {
    const { base, top, front } = ledge;
    const rise = top - base;
    const { run } = LEDGE_STAIRS;
    const angle = (Math.atan2(rise, run) * 180) / Math.PI;
    const length = Math.hypot(run, rise);
    const width = halfX * 2;
    add(box(width, 0.88, length), {
      at: [x, base + rise / 2 + 0.25 - (0.88 * run) / length, z - (0.88 * rise) / length],
      turn: [angle, 0, 0],
      color: '#ddbd8c',
      surface: 'stone',
    });
    add(box(width + 0.06, 0.11, length), {
      at: [x, base + rise / 2 + 0.235, z],
      turn: [angle, 0, 0],
      color: CAPS[2],
      surface: 'stone',
    });
    for (const [end, level] of [
      [front, top],
      [front + run, base],
    ]) {
      add(box(width + 0.04, 0.67, 0.48), {
        at: [x, level - 0.34, end],
        color: '#e3c79c',
        surface: 'stone',
      });
      add(box(width + 0.15, 0.13, 0.52), {
        at: [x, level + 0.29, end],
        color: CAPS[2],
        surface: 'stone',
      });
    }
    add(post(0.15, 0.09), { at: [x, top + 0.46, front], finish: 'brass', color: '#d39636' });
    add(post(0.08, 0.16), { at: [x, top + 0.55, front], finish: 'brass', color: '#e3ae48' });
    glow(ball(0.215), { at: [x, top + 0.78, front], color: '#fff2c2' });
    for (const [offset, depth, radius, tone] of [
      [0.75, 0.63, 0.48, 0],
      [1.34, 0.51, 0.59, 1],
      [1.93, 0.58, 0.42, 0],
      [1.06, 0.96, 0.34, 2],
      [1.71, 0.97, 0.32, 2],
    ]) {
      const px = x + side * offset;
      const pz = front + depth;
      add(SHRUB, {
        at: [px, heightAt(px, pz) + radius * 0.19, pz],
        scale: [radius * 1.05, radius * 1.12, radius],
        turn: [0, offset * 360, 0],
        surface: 'grass',
        color: SHRUB_COLORS[season][tone],
      });
    }
  }
};

/** 비스듬히 누운 돌 안쪽에 풀을 모아 심고, 작은 조약돌 사이에는 틈을 남깁니다. */
const addRockGardens = (add: Add) => {
  for (const { x, z, key, size, width, height, turn } of MEADOW_ROCKS) {
    add(fieldstone(key), {
      at: [x, heightAt(x, z) - 0.012, z],
      color: STONES[key % STONES.length],
      surface: 'stone',
      scale: [width, height, size * 0.93],
      turn: [0, (turn * 180) / Math.PI, 0],
    });
    if (size < 0.14) continue;
    const edge = { x: x - Math.sin(turn) * size * 0.93, z: z - Math.cos(turn) * size * 0.93 };
    if (key % 4 === 0) {
      const u = x + Math.sin(turn) * size * 0.88;
      const v = z + Math.cos(turn) * size * 0.88;
      sprig(add, u, heightAt(u, v), v, key, size * 0.44);
      addTuft(add, { x: u + size * 0.38, z: v + size * 0.35 }, key + 3, size * 0.63);
    }
    addTuft(add, edge, key, size * 0.62);
    addTuft(add, { x: edge.x + size * 0.34, z: edge.z + size * 0.29 }, key + 2, size * 0.4);
  }
};

/** 바깥 언덕에는 키가 다른 관목을 나무 한편에만 모아 둡니다. */
const addShrubs = (add: Add, season: VillageSeason) => {
  VILLAGE_TREES.forEach((tree, index) => {
    if (Math.hypot(tree.x - VILLAGE_BOUNDS.x, tree.z - VILLAGE_BOUNDS.z) <= VILLAGE_BOUNDS.radius)
      return;
    const angle = scatter(index, 47) * Math.PI * 2;
    const size = 0.48 + scatter(index, 48) * 0.42;
    for (let i = 0; i < 3; i += 1) {
      const x = tree.x + Math.sin(angle + i * 0.78) * size;
      const z = tree.z + Math.cos(angle + i * 0.78) * size;
      if (!isMeadow({ x, z })) continue;
      const radius = size * (i === 1 ? 1 : 0.68);
      add(DISTANT_CROWN, {
        at: [x, heightAt(x, z) + radius * 0.19, z],
        scale: [radius, radius * 0.82, radius],
        color: SHRUB_COLORS[season][i],
        surface: 'grass',
      });
    }
  });
};

/** 길가와 의자 뒤에 잎과 꽃을 조금씩 모아 심습니다. */
const addFlowers = (add: Add, season: VillageSeason) => {
  const stem = post(0.01, 1, 5);
  FLOWER_BEDS.forEach((bed, group) => {
    for (let i = 0; i < 3; i += 1) {
      const x = bed.x + (i - 1) * 0.31;
      const z = bed.z - scatter(group + i, 8) * 0.22;
      const size = 0.17 + scatter(group + i, 13) * 0.17;
      add(SHRUB, {
        at: [x, heightAt(x, z) + size * 0.17, z],
        scale: [size * 1.16, size * 0.92, size],
        turn: [0, scatter(group, i) * 360, 0],
        color: SHRUB_COLORS[season][i],
        surface: 'grass',
      });
    }
    if (season === 'winter' || season === 'autumn') return;
    for (let index = 0; index < 6; index += 1) {
      const key = group * 31 + index;
      const angle = index * 2.4 + group;
      const distance = 0.18 + scatter(key, 2) * 0.34;
      const x = bed.x + Math.cos(angle) * distance;
      const z = bed.z + 0.21 + Math.sin(angle) * distance * 0.69;
      const ground = heightAt(x, z);
      const tall = 0.2 + scatter(key, 3) * 0.18;
      const lean = 5 + scatter(key, 4) * 13;
      const span = tall * Math.tan((lean * Math.PI) / 180);
      const dx = Math.cos(angle) * span;
      const dz = Math.sin(angle) * span;
      sprig(add, x, ground, z, key, 0.155);
      add(stem, {
        at: [x + dx / 2, ground + tall / 2, z + dz / 2],
        scale: [1, Math.hypot(tall, span), 1],
        turn: [lean, 90 - (angle * 180) / Math.PI, 0],
        finish: 'leaf',
        color: '#62883b',
      });
      bloom(
        add,
        x + dx,
        ground + tall,
        z + dz,
        PETALS[index % 3 === 0 ? 2 : group % 3],
        12 + scatter(key, 6) * 37,
        0.59 + scatter(key, 7) * 0.48,
        (scatter(key, 8) - 0.5) * 120,
      );
    }
  });
};

/** 밑동은 넓고 끝은 휘어진 풀잎입니다. 양쪽에서 보이도록 얇은 앞뒷면을 함께 둡니다. */
const BLADE = {
  positions: [
    -0.19, 0, 0, 0.19, 0, 0, -0.18, 0.56, 0.08, 0.18, 0.56, 0.08, -0.08, 0.87, 0.28, 0.08, 0.87,
    0.28, 0, 0.93, 0.41,
  ],
  normals: [
    0, 0.5, -0.8, 0, 0.5, -0.8, -0.3, 0.72, -0.61, 0.3, 0.72, -0.61, -0.2, 0.95, -0.19, 0.2, 0.95,
    -0.19, 0, 1, 0,
  ],
  indices: [
    0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 2, 1, 0, 2, 3, 1, 4, 3, 2, 4, 5, 3, 6, 5, 4,
  ],
  shades: [0.56, 0.56, 0.88, 0.94, 1.03, 1.06, 1.13],
};
const SHRUB_COLORS = {
  spring: ['#729d3c', '#86ae44', '#63923b'],
  summer: ['#498142', '#73a83e', '#508539'],
  autumn: ['#a0522a', '#d58b2e', '#bf6329'],
  winter: ['#789d9d', '#adcad4', '#8caea9'],
} as const;
const TUFT_COLORS = ['#8ca937', '#b8ca52', '#729436', '#9abd48'];

/** 같은 자리에서 바깥으로 벌어지는 짧은 잎입니다. 크기와 방향을 묶음마다 달리합니다. */
const addTuft = (add: Add, { x, z }: Spot, seed: number, size: number) => {
  const ground = heightAt(x, z);
  for (let i = 0; i < 4; i += 1) {
    const angle = scatter(seed, 32) * 360 + i * 99;
    const lean = 9 + scatter(seed + i, 31) * 30;
    const tall = size * (0.68 + scatter(seed + i, 34) * 0.5);
    add(BLADE, {
      at: [x, ground - 0.018, z],
      turn: [lean, angle, 0],
      scale: [tall * 0.85, tall, tall],
      color: TUFT_COLORS[(seed + i) % TUFT_COLORS.length],
    });
  }
};

/** 풀포기를 작은 무리로 모으고 길, 광장, 물, 건물은 비웁니다. */
const addTufts = (add: Add, season: VillageSeason) => {
  for (let index = 0; index < 420; index += 1) {
    const angle = scatter(index, 21) * Math.PI * 2;
    const away = Math.sqrt(scatter(index, 22)) * (VILLAGE_BOUNDS.radius + 2);
    const x = VILLAGE_BOUNDS.x + Math.cos(angle) * away;
    const z = VILLAGE_BOUNDS.z + Math.sin(angle) * away;
    if (!isMeadow({ x, z })) continue;
    const size = 0.115 + scatter(index, 23) * 0.135;
    addTuft(add, { x, z }, index, size);
    if (index % 3 === 0) {
      addTuft(add, { x: x + 0.19, z: z - 0.08 }, index + 1, size * 0.64);
      addTuft(add, { x: x - 0.16, z: z + 0.14 }, index + 2, size * 0.47);
    }
  }
  if (season === 'autumn') return;
  // 낮은 야생화는 길을 막지 않게 풀밭에 몇 송이씩 피웁니다.
  for (let i = 0; i < 160; i++) {
    const x = (scatter(i, 63) - 0.5) * 43,
      z = (scatter(i, 64) - 0.5) * 42;
    if (!isMeadow({ x, z })) continue;
    for (let j = 0; j < 4; j++) {
      const a = i + j * 2.4;
      const u = x + 0.155 * j * Math.cos(a),
        v = z + 0.126 * j * Math.sin(a);
      const y = heightAt(u, v);
      addTuft(add, { x: u, z: v }, i + j, 0.131);
      bloom(
        add,
        u,
        y + 0.062,
        v,
        j === 0 ? '#ffbc52' : PETALS[i % 3],
        10 + scatter(i, j) * 30,
        0.42 + scatter(j, i) * 0.23,
        scatter(i + j, 57) * 360,
      );
    }
  }
  // 꽃 뒤와 나무 밑동에도 잎이 겹쳐 올라오게 합니다.
  FLOWER_BEDS.forEach(({ x, z }, index) => {
    for (let i = 0; i < 7; i += 1) {
      const angle = i * 2.4 + index;
      const radius = 0.46 + scatter(i, index) * 0.48;
      const spot = { x: x + Math.cos(angle) * radius, z: z + Math.sin(angle) * radius };
      if (isMeadow(spot)) addTuft(add, spot, index * 7 + i, 0.16 + scatter(index, i) * 0.18);
    }
  });
};

/**
 * 다리, 긴 의자, 단과 돌계단, 강가의 돌과 부들, 꽃과 풀포기를 담습니다.
 *
 * @param solid 빛을 받는 덩어리입니다.
 * @param season 풀과 꽃, 길가의 잎에 적용할 계절입니다.
 * @param light 갤러리 계단에 켜는 등입니다.
 */
export const addVillageNature = (
  { add }: Pick<ShapeBatch, 'add'>,
  light: Pick<ShapeBatch, 'add'>,
  season: VillageSeason,
) => {
  VILLAGE_BRIDGES.forEach(bridge => addBridge(add, bridge));
  VILLAGE_BENCHES.forEach(bench => addBench(add, bench));
  VILLAGE_LEDGES.forEach((ledge, index) => addLedge(add, ledge, index));
  addGalleryRails(add, light.add, season);
  addSketchTable(add);
  addPlanters(add);
  addRiverside(add);
  addShrubs(add, season);
  addRockGardens(add);
  addFlowers(add, season);
  if (season !== 'winter') addTufts(add, season);
  if (season === 'spring' || season === 'autumn') addFallenLeaves(add, season);
};
