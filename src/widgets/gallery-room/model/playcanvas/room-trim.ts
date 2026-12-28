import type { GraphicsDevice } from 'playcanvas';

import { box, createShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import type { RoomSpec } from '@/widgets/gallery-room/model/room-spec';

/** 아치 기둥의 바깥 면에서 끊습니다. 옆벽은 방이 배경으로 사라지는 지점까지 잇습니다. */
export const wallRuns = ({ bounds: { left, right, back }, fade, hall }: RoomSpec) => [
  ...(hall === 'illustration'
    ? [
        { from: left, to: 1.19, turn: 0 },
        { from: 3.1, to: right, turn: 0 },
      ]
    : [{ from: left, to: right, turn: 0 }]),
  { from: back, to: fade.z[1], turn: 90 },
  { from: back, to: fade.z[1], turn: -90 },
];

/**
 * 로비와 같은 꿀빛 목재로 허리벽 위를 두릅니다. 기존 몰딩의 높이에 맞추고
 * 허리벽이 없는 커머셜 관에만 소파와 같은 청색 패널을 덧댑니다.
 */
export const createRoomTrim = (device: GraphicsDevice, spec: RoomSpec) => {
  const {
    bounds: { left, right, back },
    hall,
  } = spec;
  const height = { commission: 0.58, photo: 0.53, illustration: 0.845 }[hall];
  const batch = createShapeBatch();
  for (const { from, to, turn } of wallRuns(spec)) {
    const length = to - from;
    const center = (from + to) / 2;
    /** 벽에서 안으로 들어오는 방향을 기준으로 널을 붙입니다. */
    const strip = (
      y: number,
      h: number,
      depth: number,
      color: string,
      width = length,
      offset = 0,
    ) => {
      const along = center + offset;
      const inset = depth / 2 - 0.005;
      batch.add(box(width, h, depth, 0.012), {
        at:
          turn === 0
            ? [along, y, back + inset]
            : [turn === 90 ? left + inset : right - inset, y, along],
        color,
        turn: [0, turn, 0],
      });
    };
    if (hall === 'commission') {
      strip(0, height, 0.042, '#627797');
      strip(0, 0.09, 0.06, '#465b78');
      const panels = Math.round(length / 0.74);
      for (let i = 1; i < panels; i += 1)
        strip(0.09, height - 0.12, 0.051, '#7589a7', 0.046, length * (i / panels - 0.5));
    }
    strip(height - 0.055, 0.035, 0.065, '#7e492c');
    strip(height - 0.026, 0.043, 0.082, '#ba7744');
    strip(height + 0.015, 0.012, 0.074, '#e0af65');
  }
  return batch.build(device);
};
