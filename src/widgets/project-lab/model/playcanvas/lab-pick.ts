import { BoundingBox, type Ray, Vec3 } from 'playcanvas';

import {
  DISK_RACK,
  DISK_SCALE,
  diskLayout,
  RACK_CENTER,
} from '@/widgets/project-lab/model/disk-motion';
import { DESK, DESKTOP, type Station } from '@/widgets/project-lab/model/lab-walk';

export type LabTarget = Station | number | 'eject' | 'open';

/** 컴퓨터를 이루는 물체 중심과 크기를 방 좌표로 옮깁니다. 가까이에서만 디스켓 한 장씩 고릅니다. */
const atDesk = (x: number, y: number, z: number, width: number, height: number, depth: number) =>
  new BoundingBox(
    new Vec3(
      DESKTOP.x + x * DESKTOP.scale,
      DESKTOP.y + y * DESKTOP.scale,
      DESKTOP.z + z * DESKTOP.scale,
    ),
    new Vec3(width, height, depth).mulScalar(DESKTOP.scale / 2),
  );
const notes = atDesk(3.55, 0.33, 1.44, 2.45, 0.89, 2.2);
const stations: [LabTarget, BoundingBox][] = [
  ['notes', notes],
  ['scope', new BoundingBox(new Vec3(-3.14, 1.63, -2.55), new Vec3(1.56, 1.63, 1.62))],
  ['scope', new BoundingBox(new Vec3(-3.94, 3.9, -2.9), new Vec3(0.94, 1.4, 1.1))],
  ['scope', new BoundingBox(new Vec3(-4.59, 5.9, -3.78), new Vec3(0.86, 1.02, 0.96))],
  ['desk', atDesk(0, 2, 0, 4.8, 4.7, 5.8)],
  [
    'desk',
    atDesk(
      RACK_CENTER.x,
      1.23 * DISK_SCALE,
      RACK_CENTER.z,
      3 * DISK_SCALE,
      2.46 * DISK_SCALE,
      3.67 * DISK_SCALE,
    ),
  ],
  [
    'desk',
    new BoundingBox(
      new Vec3(DESK.x, DESK.y / 2, DESK.z + 0.375 * DESK.scale),
      new Vec3(5 * DESK.scale, DESK.y / 2, 2.925 * DESK.scale),
    ),
  ],
];
const devices: [LabTarget, BoundingBox][] = [
  ['notes', notes],
  ['eject', atDesk(1.285, 0.87, 0.31, 0.86, 0.72, 0.48)],
  ['open', atDesk(0, 3.19, 0.219, 3.29, 2.15, 0.28)],
];

/** 디스켓이 서로 겹쳐 있어 앞쪽부터 기울어진 면과 광선의 실제 교점을 봅니다. */
const pickDisk = (ray: Ray, count: number) => {
  const { origin: o, direction: d } = ray;
  const scale = DESKTOP.scale * DISK_SCALE;
  const { slots } = diskLayout(count);
  for (let i = slots.length - 1; i >= 0; i--) {
    const { x, y, z, pitch } = DISK_RACK[slots[i]];
    // 종이가 위로 오게 반 바퀴 돌린 뒤 라벨 표면까지의 두께를 더합니다.
    const slope = -Math.tan(pitch);
    const surface = (0.04 * scale) / Math.cos(pitch);
    const dy = o.y - DESKTOP.y - y * DESKTOP.scale;
    const t = (DESKTOP.z + z * DESKTOP.scale + surface - o.z + slope * dy) / (d.z - slope * d.y);
    if (
      t > 0 &&
      Math.abs(dy + t * d.y) < 0.69 * scale * Math.cos(pitch) &&
      Math.abs(o.x + t * d.x - DESKTOP.x - x * DESKTOP.scale) < 0.71 * scale
    )
      return i;
  }
};

// 확대할 때는 넓은 책상 대신 모니터 테두리와 컴퓨터 본체만 보호합니다.
const computer = atDesk(0, 2.24, -0.97, 3.82, 4.48, 2.56);

/** 디스켓을 고를 때만 꽂이와 책상 전체를 눌러도 물러나지 않습니다. */
export const isOnDesk = (ray: Ray, focused: boolean) =>
  focused
    ? computer.intersectsRay(ray)
    : stations.some(([target, box]) => target !== 'scope' && box.intersectsRay(ray));

/** 방을 둘러볼 때와 책상에 앉았을 때 고를 수 있는 대상을 구분합니다. */
export const pickLab = (ray: Ray, atComputer: boolean, count: number) => {
  const slot = atComputer ? pickDisk(ray, count) : undefined;
  return slot ?? (atComputer ? devices : stations).find(([, box]) => box.intersectsRay(ray))?.[0];
};
