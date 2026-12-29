/* @vitest-environment node */

import path from 'node:path';

import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/decoder';

import { HALL_SLOT_IDS, HALL_WALL_HEIGHT, HALL_WALLS } from '@/entities/gallery/model/hall-walls';
import { TABLET_SIZE } from '@/widgets/gallery-room/model/room-textures';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';

const { slots } = COMMERCIAL_ROOM_SPEC;

describe('COMMERCIAL_ROOM_SPEC', () => {
  it('두 태블릿에서 왼쪽 위부터 그리면 같은 비율과 방향으로 화면 전체에 닿아야 한다', async () => {
    const { model, screen } = COMMERCIAL_ROOM_SPEC.assets.decor;
    await MeshoptDecoder.ready;
    const document = await new NodeIO()
      .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
      .read(path.join(process.cwd(), 'public', model));
    const nodes = document.getRoot().listNodes();

    for (const side of ['L', 'R']) {
      const node = nodes.find(item => item.getName() === `${screen}_${side}`);
      const face = node?.getMesh()?.listPrimitives()[0];
      const uv = face?.getAttribute('TEXCOORD_0');
      const position = face?.getAttribute('POSITION');
      if (!node || !uv || !position) throw new Error(`${side} 화면의 좌표가 없습니다.`);

      const matrix = node.getWorldMatrix();
      const points = Array.from({ length: position.getCount() }, (_, index) => {
        const [x, y, z] = position.getElement(index, [0, 0, 0]);
        const [u, v] = uv.getElement(index, [0, 0]);
        const world = [0, 1, 2].map(
          k => matrix[k] * x + matrix[k + 4] * y + matrix[k + 8] * z + matrix[k + 12],
        );

        return { u, v, world };
      });
      const corners = points.sort((a, b) => a.v - b.v || a.u - b.u);
      expect(corners.map(({ u, v }) => [u, v])).toEqual([
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]);
      const [tl, tr, bl, br] = corners.map(point => point.world);
      expect(tl[0]).toBeLessThan(tr[0]);
      expect(tl[1]).toBeGreaterThan(bl[1]);
      // 두 대각선이 같은 중심에서 만나야 삼각형의 경계를 지나도 펜 끝이 밀리지 않습니다.
      tl.forEach((value, k) => expect(value + br[k]).toBeCloseTo(tr[k] + bl[k], 4));
      const width = Math.hypot(...tr.map((value, k) => value - tl[k]));
      const height = Math.hypot(...bl.map((value, k) => value - tl[k]));
      expect(width / height).toBeCloseTo(TABLET_SIZE.width / TABLET_SIZE.height, 3);
    }
  });

  it('자리마다 작품을 하나씩 걸므로, 자리 이름이 서로 겹치지 않아야 한다', () => {
    const ids = slots.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('관리자가 고를 수 있는 자리여야 하므로, 모든 자리가 커머셜 관의 자리 목록에 있어야 한다', () => {
    slots.forEach(({ id }) => {
      expect(HALL_SLOT_IDS[COMMERCIAL_ROOM_SPEC.hall]).toContain(id);
    });
  });

  it('3D 방의 자리를 바꾸면, 관리자 전개도의 순서와 크기도 같아야 한다', () => {
    expect(HALL_SLOT_IDS.commission).toEqual(slots.map(({ id }) => id));

    const slotById = new Map(
      HALL_WALLS.commission.flatMap(wall => wall.slots.map(slot => [slot.id, slot])),
    );
    slots.forEach(({ id, position, size, style }) => {
      expect(slotById.get(id)).toMatchObject({ align: style.align, height: size, width: size });
      expect(slotById.get(id)?.y).toBeCloseTo(HALL_WALL_HEIGHT - position[1]);
    });
  });
});
