/* @vitest-environment node */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { HALL_SLOT_IDS, HALL_WALL_HEIGHT, HALL_WALLS } from '@/entities/gallery/model/hall-walls';
import { listTexturePaths } from '@/widgets/gallery-room/model/named-textures';
import { resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import {
  resolveDecorTexturePaths,
  resolveRoomLighting,
  resolveRoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import { ROOM_TIMES, type RoomSlot } from '@/widgets/gallery-room/model/room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

const slots: readonly RoomSlot[] = PHOTO_ROOM_SPEC.slots;
const slotById = new Map(slots.map(slot => [slot.id, slot]));
/** 전개도의 벽이 시작하는 곳에서 잰, 방 좌표의 벽 방향입니다. */
const ALONG: Record<string, (slot: RoomSlot) => number> = {
  back: ({ position: [x] }) => x - PHOTO_ROOM_SPEC.bounds.left,
  left: ({ position: [, , z] }) => -z + 2,
  right: ({ position: [, , z] }) => PHOTO_ROOM_SPEC.bounds.back * -1 + z,
};

describe('PHOTO_ROOM_SPEC', () => {
  it('자리마다 작품을 하나씩 걸므로, 자리 이름이 서로 겹치지 않아야 한다', () => {
    const ids = slots.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('저장된 배치가 그대로 걸리려면, 관리자 전개도와 같은 자리를 같은 순서로 써야 한다', () => {
    expect(HALL_SLOT_IDS.photo).toEqual(slots.map(({ id }) => id));
  });

  it('전개도의 자리가 방의 자리와 같은 곳에 같은 크기로 있어야 한다', () => {
    HALL_WALLS.photo.forEach(wall =>
      wall.slots.forEach(({ height, id, width, x, y }) => {
        const slot = slotById.get(id);
        if (!slot) throw new Error(`${id} 자리가 방에 없습니다.`);
        const frame = resolveFrame(slot, 1);

        // 수납장 위 액자는 전개도에서 left3와 겹치지 않게 벽을 따라 6cm 옮겨 두었습니다.
        const along = ALONG[wall.id](slot);
        if (id === 'desk1') expect(Math.abs(along - x)).toBeLessThanOrEqual(0.07);
        else expect(along).toBeCloseTo(x, 3);
        expect(HALL_WALL_HEIGHT - slot.position[1]).toBeCloseTo(y, 3);
        expect(Math.max(width, height)).toBeCloseTo(slot.size);
        if (slot.aspect) expect(frame.width / frame.height).toBeCloseTo(width / height);
      }),
    );
  });

  it('액자 넷은 구운 칸 0~3을 차례로 읽고, 사진 벽의 칸은 모두 판 하나의 구운 칸에서 제 자리를 읽어야 한다', () => {
    expect(slots.slice(0, 4).every(({ light }) => light === undefined)).toBe(true);

    const prints = slots.filter(({ id }) => id.startsWith('wall'));
    expect(prints).toHaveLength(44);
    prints.forEach(({ light, size }) => {
      const panel = light?.panel;
      if (!panel) throw new Error('사진 벽의 칸은 판에서 빛을 읽어야 합니다.');

      expect(light.cell).toBe(4);
      expect(Math.abs(panel.offset[0]) + size / 2).toBeLessThanOrEqual(panel.width / 2);
      expect(Math.abs(panel.offset[1]) + size / 2).toBeLessThanOrEqual(panel.height / 2);
    });
  });

  it('필름은 빛 상자에서 제 빛을 내고, 상자의 조명을 따라야 한다', () => {
    slots
      .filter(({ id }) => id.startsWith('film'))
      .forEach(({ style }) => expect(style.backlit?.lamp).toBe('shelf'));
  });

  it('관리자가 자리를 고를 수 있게, 같은 벽의 전개도 자리끼리 겹치지 않아야 한다', () => {
    HALL_WALLS.photo.forEach(({ slots: boardSlots }) =>
      boardSlots.forEach((slot, index) =>
        boardSlots.slice(index + 1).forEach(other => {
          const isApart =
            Math.abs(slot.x - other.x) >= (slot.width + other.width) / 2 ||
            Math.abs(slot.y - other.y) >= (slot.height + other.height) / 2;

          expect(isApart, `${slot.id}와 ${other.id}`).toBe(true);
        }),
      ),
    );
  });

  it('소품에 입히는 자리는, 저장된 배치가 밀리지 않게 기존 51자리 뒤에 있어야 한다', () => {
    const surfaces = slots.filter(({ surface }) => surface);

    expect(surfaces.map(({ id }) => id)).toEqual(HALL_SLOT_IDS.photo.slice(51));
    expect(surfaces).toHaveLength(7);
    expect(HALL_SLOT_IDS.photo).toHaveLength(58);
  });

  it('소품에 입히는 자리마다, 장식 모델에 같은 이름의 메시가 있어야 한다', () => {
    // GLB의 첫 덩어리는 압축하지 않은 JSON이라, 메시 이름은 바로 읽을 수 있습니다.
    const glb = readFileSync(
      path.join(process.cwd(), 'public', PHOTO_ROOM_SPEC.assets.decor.model),
    );
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as {
      nodes: { mesh?: number; name?: string }[];
    };
    const meshNames = new Set(
      json.nodes.filter(node => node.mesh !== undefined).map(node => node.name),
    );

    slots
      .flatMap(({ surface }) => (surface ? [surface] : []))
      .forEach(surface => expect(meshNames).toContain(surface));
  });

  it.each(ROOM_TIMES)('%s에 받는 파일이, 모두 public에 있어야 한다', time => {
    const lighting = resolveRoomLighting(PHOTO_ROOM_SPEC.lighting, time);
    const decor = resolveDecorTexturePaths(PHOTO_ROOM_SPEC.assets.decor, lighting);
    const files = [
      PHOTO_ROOM_SPEC.assets.model,
      PHOTO_ROOM_SPEC.assets.decor.model,
      ...listTexturePaths(resolveRoomTexturePaths(PHOTO_ROOM_SPEC.assets, lighting)),
      ...(decor ? listTexturePaths(decor) : []),
    ];

    expect(decor).not.toBeNull();
    files.forEach(file => {
      expect(existsSync(path.join(process.cwd(), 'public', file))).toBe(true);
    });
  });
});
