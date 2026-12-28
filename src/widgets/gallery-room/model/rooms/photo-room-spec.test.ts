/* @vitest-environment node */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { HALL_SLOT_IDS, HALL_WALL_HEIGHT, HALL_WALLS } from '@/entities/gallery/model/hall-walls';
import { CUTAWAY_FADE_DEPTH } from '@/widgets/gallery-room/model/playcanvas/room-chunks';
import {
  resolveCutDistance,
  resolveFocusDistance,
  resolveFrame,
} from '@/widgets/gallery-room/model/room-layout';
import type { RoomSlot } from '@/widgets/gallery-room/model/room-spec';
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

  it('필름은 빛 상자에서 제 빛을 내고, 상자의 조명을 따라야 한다', () => {
    slots
      .filter(({ id }) => id.startsWith('film'))
      .forEach(({ style }) => expect(style.backlit?.lamp).toBe('shelf'));
  });

  it.each([390 / 844, 1232 / 776])(
    '화면 비율이 %s일 때 아래 필름은 틀만 남기고 트롤리 위 소품을 걷어내며 위 필름은 벽등을 보존해야 한다',
    aspect => {
      // photo_room.v7, photo_decor.v6, gallery_props.v2에서 잰 방 좌표입니다.
      const frameFront = -2.373;
      const propBack = -2.089;
      const lampFront = PHOTO_ROOM_SPEC.bounds.back + 0.188;
      for (const id of ['film1', 'film2', 'film3']) {
        const slot = slotById.get(id);
        if (!slot) throw new Error(`${id} 자리가 없습니다.`);
        const distance = resolveFocusDistance(
          PHOTO_ROOM_SPEC.camera,
          resolveFrame(slot, 1),
          aspect,
        );
        const cameraZ = slot.position[2] + distance;
        const cut = resolveCutDistance(slot, distance);
        expect(cut).toBeLessThan(cameraZ - frameFront);
        if (id === 'film1') expect(cut).toBeLessThan(cameraZ - lampFront);
        if (id === 'film3') expect(cut - CUTAWAY_FADE_DEPTH).toBeGreaterThan(cameraZ - propBack);
      }
    },
  );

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
});
