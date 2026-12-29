import { BoundingBox, type CameraComponent, Ray, Vec3 } from 'playcanvas';

import {
  DISK_RACK,
  DISK_SCALE,
  diskLayout,
  RACK_CENTER,
} from '@/widgets/project-lab/model/disk-motion';
import { DESK, type Station } from '@/widgets/project-lab/model/lab-walk';

export type LabTarget = Station | number | 'eject' | 'open';

/** 컴퓨터를 이루는 물체 중심과 크기를 방 좌표로 옮깁니다. 가까이에서만 디스켓 한 장씩 고릅니다. */
const atDesk = (x: number, y: number, z: number, width: number, height: number, depth: number) =>
  new BoundingBox(
    new Vec3(DESK.x + x * DESK.scale, DESK.y + y * DESK.scale, DESK.z + z * DESK.scale),
    new Vec3(width, height, depth).mulScalar(DESK.scale / 2),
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
  ['desk', atDesk(0, -1.6, 0, 10, 3.2, 6.6)],
];
const devices: [LabTarget, BoundingBox][] = [
  ['notes', notes],
  ['eject', atDesk(1.285, 0.87, 0.31, 0.86, 0.72, 0.48)],
  ['open', atDesk(0, 3.19, 0.219, 3.29, 2.15, 0.28)],
];

/** 디스켓이 서로 겹쳐 있어 앞쪽부터 기울어진 면과 광선의 실제 교점을 봅니다. */
const pickDisk = (ray: Ray, count: number) => {
  const { origin: o, direction: d } = ray;
  const scale = DESK.scale * DISK_SCALE;
  const { slots } = diskLayout(count);
  for (let i = slots.length - 1; i >= 0; i--) {
    const { x, y, z, pitch } = DISK_RACK[slots[i]];
    // 종이가 위로 오게 반 바퀴 돌린 뒤 라벨 표면까지의 두께를 더합니다.
    const slope = -Math.tan(pitch);
    const surface = (0.04 * scale) / Math.cos(pitch);
    const dy = o.y - DESK.y - y * DESK.scale;
    const t = (DESK.z + z * DESK.scale + surface - o.z + slope * dy) / (d.z - slope * d.y);
    if (
      t > 0 &&
      Math.abs(dy + t * d.y) < 0.69 * scale * Math.cos(pitch) &&
      Math.abs(o.x + t * d.x - DESK.x - x * DESK.scale) < 0.71 * scale
    )
      return i;
  }
};

/** 화면의 한 점에서 장면 속으로 뻗은 광선입니다. */
const rayAt = (camera: CameraComponent, x: number, y: number) => {
  const origin = camera.screenToWorld(x, y, 0.05);
  return new Ray(origin, camera.screenToWorld(x, y, 2).sub(origin).normalize());
};

/** 책상이나 그 위의 물건을 눌렀는지 봅니다. 디스켓을 살짝 빗나간 손가락이 책상에서 물러나게 하지 않습니다. */
export const isOnDesk = (camera: CameraComponent, x: number, y: number) => {
  const ray = rayAt(camera, x, y);
  return stations.some(([target, box]) => target !== 'scope' && box.intersectsRay(ray));
};

/** 픽셀 좌표에서 광선을 쏴 앞쪽 물건부터 확인합니다. */
export const pickLab = (
  camera: CameraComponent,
  x: number,
  y: number,
  atComputer: boolean,
  count: number,
) => {
  const ray = rayAt(camera, x, y);
  const slot = atComputer ? pickDisk(ray, count) : undefined;
  return slot ?? (atComputer ? devices : stations).find(([, box]) => box.intersectsRay(ray))?.[0];
};
