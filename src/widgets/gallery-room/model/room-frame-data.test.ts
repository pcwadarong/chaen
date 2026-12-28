/* @vitest-environment node */

import { buildFramesData } from '@/widgets/gallery-room/model/room-frame-data';
import { resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

describe('buildFramesData', () => {
  it('좌우 벽에 걸린 틀은 법선이 단위 벡터이고 바깥 모따기에서 옆면과 앞면의 법선이 끊기지 않아야 한다', () => {
    const print = PHOTO_ROOM_SPEC.slots.find(({ id }) => id === 'wall1');
    assert.isDefined(print);
    const style = { ...print.style, depth: 0.04, width: 0.018 };
    for (const side of [-1, 1]) {
      const slot = {
        ...print,
        style,
        position: [0, 0, 0] as const,
        rotationY: (side * Math.PI) / 2,
      };
      const frame = resolveFrame(slot);
      const { positions, normals } = buildFramesData([slot], [frame]);
      expect(normals).toHaveLength(positions.length);
      const top = frame.offsetY + frame.height / 2;
      const seams = new Map<string, number[]>();
      for (let i = 0; i < positions.length; i += 9) {
        const vertices = [i, i + 3, i + 6];
        // 위쪽 가로대만 비교합니다. 세로대와 만나는 모서리의 법선은 달라도 됩니다.
        const horizontal = vertices.every(v => positions[v + 1] >= top - style.width - 1e-6);
        for (const v of vertices) {
          const normal = normals.slice(v, v + 3);
          expect(Math.hypot(...normal)).toBeCloseTo(1, 5);
          if (!horizontal || positions[v + 1] < top - style.width / 2) continue;
          const key = positions.slice(v, v + 3).join(',');
          const previous = seams.get(key);
          if (previous)
            normal.forEach((value, axis) => expect(value).toBeCloseTo(previous[axis], 5));
          seams.set(key, normal);
        }
      }
      const directions = Array.from(seams.values());
      expect(directions.some(([, y]) => y > 0.99)).toBe(true);
      expect(directions.some(([x]) => x * side > 0.99)).toBe(true);
    }
  });

  it('틀이 모서리를 깎는 폭보다 가늘어도, 틀의 어떤 점도 액자 바깥으로 나가지 않아야 한다', () => {
    const print = PHOTO_ROOM_SPEC.slots.find(({ id }) => id === 'wall1');
    if (!print) throw new Error('사진 벽 자리가 없습니다.');
    // 벽에 닿는 면의 가운데를 원점에 두고 돌리지 않아, 점의 x, y가 곧 액자 안의 위치가 됩니다.
    const slot = { ...print, position: [0, 0, 0] as const, rotationY: 0 };
    const frame = resolveFrame(slot);
    const { positions } = buildFramesData([slot], [frame]);

    expect(positions.length).toBeGreaterThan(0);
    for (let index = 0; index < positions.length; index += 3) {
      expect(Math.abs(positions[index])).toBeLessThanOrEqual(frame.width / 2 + 1e-6);
      expect(Math.abs(positions[index + 1] - frame.offsetY)).toBeLessThanOrEqual(
        frame.height / 2 + 1e-6,
      );
    }
  });
});
