import { Vec3 } from 'playcanvas';

import { lathe, polar, RAD, starFace } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

export const SPRING = 4.6;
export const SLIT = { center: 231, half: 17 };

/** 천구의 경도와 고도를 장면 좌표로 바꿉니다. */
const onDome = (angle: number, height: number, r = 5.91) =>
  polar(r * Math.cos(height * RAD), angle, SPRING + r * Math.sin(height * RAD));

type Star = readonly [angle: number, altitude: number];

/** 돔 안쪽에서 읽히도록 각 기둥 사이에 별자리를 하나씩 배치합니다. 첫 별은 빛나는 길잡이별입니다. */
const CHART: readonly Star[][] = [
  [
    [83, 17],
    [78, 15],
    [76, 10],
    [72, 12],
  ],
  [
    [106, 11],
    [111, 15],
    [105, 14],
    [103, 18],
    [98, 17],
  ],
  [
    [128, 16],
    [135, 18],
    [132, 13],
    [128, 16],
    [124, 11],
    [120, 12],
  ],
  [
    [149, 12],
    [152, 8],
    [155, 11],
    [158, 8.5],
    [162, 14],
  ],
  [
    [177, 19],
    [172, 20],
    [171, 16],
    [176, 15],
    [177, 19],
    [181, 18],
    [184, 17],
    [188, 13],
  ],
  [
    [202, 14],
    [206, 10],
    [201, 8],
    [198, 10],
    [202, 14],
  ],
  [
    [254, 18],
    [258, 16],
    [261, 11],
    [256, 10],
  ],
  [
    [282, 10],
    [285, 13],
    [280, 16],
    [273, 12],
  ],
  [
    [126, 32],
    [132, 36],
    [136, 31],
    [132, 29],
  ],
  [
    [153, 31],
    [149, 34],
    [153, 38],
    [161, 35],
    [158, 31],
  ],
  [
    [181, 44],
    [175, 39],
    [179, 35],
    [173, 31],
  ],
  [
    [199, 26],
    [204, 29],
    [207, 35],
    [200, 33],
    [196, 38],
  ],
];

/** 두 별을 잇는 납작한 금실 한 가닥을 돔의 안쪽으로 향하게 합니다. */
const thread = (from: Star, to: Star) => {
  const a = new Vec3(...onDome(...from, 5.93));
  const b = new Vec3(...onDome(...to, 5.93));
  const inward = new Vec3(0, SPRING, 0).sub(a).normalize();
  const side = new Vec3().cross(inward, b.clone().sub(a)).normalize().mulScalar(0.006);
  const corners = [a.clone().sub(side), b.clone().sub(side), b.add(side), a.add(side)];
  return {
    positions: corners.flatMap(p => [p.x, p.y, p.z]),
    normals: corners.flatMap(() => [inward.x, inward.y, inward.z]),
    indices: [0, 1, 2, 0, 2, 3],
  };
};

/** 돔을 만들 때 한 번만 별을 새깁니다. 기둥과 망원경 레일 주변은 비워 둡니다. */
const addSky = (glow: ShapeBatch) => {
  const dot = starFace(false);
  const flare = starFace(true);
  /** 별의 앞면이 방 중심을 향하도록 경도와 고도만큼 기울입니다. */
  const place = ([angle, altitude]: Star, radius: number, color: string, bright = false) =>
    glow.add(bright ? flare : dot, {
      at: onDome(angle, altitude),
      turn: [altitude, angle - 180, 0],
      scale: [radius, bright ? radius * 1.34 : radius, 1],
      color,
    });
  for (const group of CHART) {
    group.forEach((star, i) => {
      if (i) glow.add(thread(group[i - 1], star), { color: '#c6ac72' });
      if (i && star[0] === group[0][0] && star[1] === group[0][1]) return;
      if (!i) place(star, 0.048, '#fff0b5', true);
      else place(star, i % 2 ? 0.023 : 0.03, '#ffe3a0');
    });
  }
  const stars = CHART.flat();
  for (let i = 0; i < 164; i++) {
    const angle = 66 + ((i * 137.508) % 230);
    const altitude = 3 + ((i * 43.37) % 55);
    if (Math.abs(angle - SLIT.center) < SLIT.half + 3 || Math.abs(((angle - 66) % 25) - 12.5) > 10)
      continue;
    if (stars.some(([a, h]) => Math.hypot(angle - a, altitude - h) < 2.3)) continue;
    if (i % 9 === 0) place([angle, altitude], 0.033, '#ffe8ad', true);
    else place([angle, altitude], 0.011 + (i % 4) * 0.003, i % 3 ? '#c1b684' : '#fff0bf');
  }
};

/** 청록색 돔의 속판을 쪼개고, 경통이 통과하는 자리에만 하늘과 황동 레일을 둡니다. */
export const addLabDome = (wall: ShapeBatch, glow: ShapeBatch) => {
  /** 같은 중심을 둔 돔의 단면을 꼭대기에서 처마까지 따라갑니다. */
  const shell = (radius: number) =>
    Array.from({ length: 25 }, (_, i) => {
      const angle = ((24 - i) * Math.PI) / 48;
      return [radius * Math.cos(angle), SPRING + radius * Math.sin(angle)] as const;
    });
  for (const [from, to] of [
    [60, SLIT.center - SLIT.half],
    [SLIT.center + SLIT.half, 300],
  ]) {
    wall.add(lathe(shell(6), Math.ceil((to - from) / 3), from, to), { color: '#3b625b' });
  }
  for (let a = 66; a < 300; a += 5) {
    if (Math.abs(a - SLIT.center) <= SLIT.half) continue;
    const beam = (a - 91) % 25 === 0;
    const w = beam ? 1.35 : 0.14;
    wall.add(lathe(shell(beam ? 5.86 : 5.97), 1, a - w, a + w), {
      color: beam ? '#a46138' : '#2c4b49',
      surface: beam ? 'wood' : undefined,
      // 방 중심 기준의 좌표 대신 꼭대기에서 처마로 내려가는 단면을 따라 결을 냅니다.
      grainAxis: beam ? 'y' : undefined,
    });
  }
  for (const side of [-1, 1]) {
    const a = SLIT.center + side * SLIT.half;
    wall.add(lathe(shell(5.8), 2, a - 1.7, a + 1.7), { color: '#263f3e' });
    for (const edge of [-1, 1]) {
      const trim = a + edge * 1.63;
      wall.add(lathe(shell(5.765), 1, trim - 0.18, trim + 0.18), {
        color: '#d69a46',
        finish: 'brass',
      });
    }
    for (let h = 3; h <= 60; h += 6)
      wall.add(ball(0.06, 6), { at: onDome(a, h, 5.78), color: '#e6aa4b', finish: 'brass' });
  }
  addSky(glow);
};
