import {
  ADDRESS_CLAMP_TO_EDGE,
  FILTER_LINEAR,
  type GraphicsDevice,
  PIXELFORMAT_R8,
  Texture,
} from 'playcanvas';

import type { RoomSolid } from '@/widgets/gallery-room/model/room-spec';

/** 로비와 전시실의 가구를 모두 덮는 한 변의 길이(m)와 표본 수입니다. */
export const CONTACT_SPAN = 16;
const SIZE = 128;

/**
 * 걸을 때 쓰는 가구의 밑면에서부터 그늘이 퍼지는 정도를 구합니다.
 * 비스듬히 놓인 매표소는 먼저 로컬 좌표로 돌리고, 겹치는 그늘은 가장 짙은 쪽만 씁니다.
 */
export const roomContact = (solids: readonly RoomSolid[]) => {
  const footprints = solids.map(solid => {
    if ('radius' in solid)
      return (x: number, z: number) => Math.hypot(x - solid.x, z - solid.z) - solid.radius;
    const { halfX, halfZ, rotationY = 0 } = solid;
    const c = Math.cos(rotationY);
    const s = Math.sin(rotationY);
    return (x: number, z: number) => {
      const dx = x - solid.x;
      const dz = z - solid.z;
      const u = Math.abs(dx * c - dz * s) - halfX;
      const v = Math.abs(dx * s + dz * c) - halfZ;
      return Math.max(u, v) <= 0 ? Math.max(u, v) : Math.hypot(Math.max(u, 0), Math.max(v, 0));
    };
  });
  return (x: number, z: number) => {
    let distance = 1;
    for (const footprint of footprints) distance = Math.min(distance, footprint(x, z));
    const t = Math.min(1, Math.max(0, (0.32 - distance) / 0.56));
    return t * t * (3 - 2 * t);
  };
};

/** 방을 만들 때 한 번만 계산합니다. 카메라를 움직여도 바닥과 러그가 같은 16KiB 그늘 지도를 씁니다. */
export const createRoomContact = (device: GraphicsDevice, solids: readonly RoomSolid[]) => {
  const shade = roomContact(solids);
  const world = (pixel: number) => ((pixel + 0.5) / SIZE - 0.5) * CONTACT_SPAN;
  const data = new Uint8Array(SIZE * SIZE);
  for (let row = 0; row < SIZE; row += 1)
    for (let col = 0; col < SIZE; col += 1)
      data[row * SIZE + col] = Math.round(255 * shade(world(col), world(row)));
  return new Texture(device, {
    addressU: ADDRESS_CLAMP_TO_EDGE,
    addressV: ADDRESS_CLAMP_TO_EDGE,
    name: 'room-contact',
    width: SIZE,
    height: SIZE,
    format: PIXELFORMAT_R8,
    levels: [data],
    minFilter: FILTER_LINEAR,
    magFilter: FILTER_LINEAR,
    mipmaps: false,
  });
};
