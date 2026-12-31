import type { AppBase, Entity, Texture } from 'playcanvas';

import { addFloorLight } from '@/entities/walker/model/playcanvas/floor-light';
import { addRoomFloor } from '@/entities/walker/model/playcanvas/room-floor';
import { createShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { OFFICE_DOORWAY, OFFICE_PROPS } from '@/widgets/office/model/office';

/** 둥근 모서리끼리 이어 러그의 솟은 가장자리와 금실 테두리에 같은 곡률을 줍니다. 바닥에 닿는 밑면은 비웁니다. */
const rugMesh = () => {
  const rug = createShapeBatch();
  const count = 36;
  const rows = [
    [0, 0.002, 0.54],
    [0.011, 0.018, 0.84],
    [0.037, 0.025, 1],
    [0.062, 0.022, 1],
    [0.174, 0.022, 1],
    [0.216, 0.022, 1],
    [0.26, 0.022, 1],
  ];
  const loop = (offset: number, y: number) => {
    const points: number[] = [];
    for (let i = 0; i < count; i++) {
      const q = Math.floor(i / 9);
      const a = (Math.PI * (q + (i % 9) / 8)) / 2;
      points.push(
        (q < 2 ? 1 : -1) * 1.706 + (0.316 - offset) * Math.sin(a),
        y,
        (q === 0 || q === 3 ? 1 : -1) * 1.166 + (0.316 - offset) * Math.cos(a),
      );
    }
    return points;
  };
  for (let j = 1; j < rows.length; j++) {
    const positions = [...loop(rows[j - 1][0], rows[j - 1][1]), ...loop(rows[j][0], rows[j][1])];
    const indices: number[] = [],
      normals: number[] = [],
      shades: number[] = [];
    for (let i = 0; i < count; i++) {
      const n = (i + 1) % count;
      indices.push(i, n, count + n, i, count + n, count + i);
      normals.push(0, 1, 0, 0, 1, 0);
      shades.push(rows[j - 1][2]);
    }
    shades.push(...Array(count).fill(rows[j][2]));
    if (j === rows.length - 1)
      for (let i = 2; i < count; i++) indices.push(count, count + i - 1, count + i);
    rug.add({ positions, normals, indices, shades }, { color: j === 5 ? '#f4be62' : '#506035' });
  }
  return rug;
};
/** 갤러리와 같은 마루와 직조 맵에 창틀 사이 햇빛과 물체 밑의 고정 그늘만 더합니다. */
export const officeFloor = (
  app: AppBase,
  root: Entity,
  maps: Record<string, Texture>,
  night: boolean,
) => {
  const floor = createShapeBatch();
  // 양옆 창을 내려다볼 때 마루가 정원까지 이어지지 않도록 벽을 따라 자릅니다.
  const edge = [
    [-3.61, -2.27],
    [-4.75, 1.35],
    [-4.75, 9],
    [4.75, 9],
    [4.75, 1.35],
    [3.61, -2.27],
  ];
  floor.add(
    {
      positions: edge.flatMap(([x, z]) => [x, 0, z]),
      normals: edge.flatMap(() => [0, 1, 0]),
      indices: [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5],
    },
    { color: '#ffb779' },
  );
  addRoomFloor(floor, rugMesh(), app, root, maps.floor, maps.weave, OFFICE_DOORWAY);
  return addFloorLight(app, root, night, patch => {
    patch(0, 0, 2.34, 1.73, 0.55);
    patch(0, 0, 1.93, 1.14, 0.72, false, 0.028);
    patch(2.4, -1.44, 1.33, 0.817, 0.71);
    patch(-2.55, 0.32, 0.48, 0.365, 0.64);
    patch(-3.68, 0.815, 0.479, 0.374, 0.6);
    patch(0, -2.226, 0.817, 0.807, 0.57, false, 2.575, true);
    const { printer, game } = OFFICE_PROPS;
    // 소품 바닥과 받침의 그늘이 함께 움직여 옆에서 봐도 공중에 뜨지 않습니다.
    for (const [item, w, d, shade] of [
      [printer, 0.709, 0.428, 0.64],
      [game, 0.424, 0.243, 0.63],
    ] as const) {
      const [x, y, z] = item.at(0, 0, 0);
      patch(x, z, w * item.scale, d * item.scale, shade, false, y + 0.003);
    }
    for (const s of [-1, 1]) {
      patch(s * 1.19, -2.228, 0.604, 0.644, night ? 0.79 : 0.55, true, 2.452, true, s < 0 ? 1 : 2);
      patch(s * 1.19, -1.815, 0.302, 0.302, night ? 0.56 : 0.36, true, 2.452, true, s < 0 ? 1 : 2);
    }
    for (const s of [-1, 1])
      for (const t of [-1, 0, 1])
        patch(
          -2.932 + s * 0.284 - t * 0.198,
          1.137 + t * 0.558,
          0.265,
          0.265,
          night ? 0.09 : 0.68,
          true,
        );
  });
};
