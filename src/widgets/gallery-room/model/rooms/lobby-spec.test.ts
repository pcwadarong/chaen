/* @vitest-environment node */

import { GALLERY_SHOWN_HALL_IDS } from '@/entities/gallery/model/halls';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';

const { doors, shell } = LOBBY_SPEC;

describe('LOBBY_SPEC', () => {
  it('지금 여는 관마다, 2층 뒷벽에 문이 하나씩 있어야 한다', () => {
    expect(doors.map(({ hallId }) => hallId).sort()).toEqual([...GALLERY_SHOWN_HALL_IDS].sort());
    doors.forEach(({ bottom }) => {
      expect(bottom[1]).toBe(shell.mezzanine.height);
      expect(bottom[2]).toBe(shell.back);
    });
  });

  it('문은 왼쪽부터 Illustration, Commercial, Photography이고, 번호도 그 순서여야 한다', () => {
    const sorted = [...doors].sort((left, right) => left.bottom[0] - right.bottom[0]);

    expect(sorted.map(({ hallId, number }) => [hallId, number])).toEqual([
      ['illustration', '01'],
      ['commission', '02'],
      ['photo', '03'],
    ]);
  });

  it('문끼리 겹치지 않고, 이름판은 문 위에 있어야 한다', () => {
    const sorted = [...doors].sort((left, right) => left.bottom[0] - right.bottom[0]);

    sorted.slice(1).forEach((door, index) => {
      const previous = sorted[index];
      expect(door.bottom[0] - previous.bottom[0]).toBeGreaterThan(
        (door.width + previous.width) / 2,
      );
    });
    doors.forEach(({ bottom, height, label }) => {
      expect(label.position[1] - label.height / 2).toBeGreaterThan(bottom[1] + height);
    });
  });

  it('매표소와 안내판은 홀 안에 있어야 한다', () => {
    [LOBBY_SPEC.booth.center, LOBBY_SPEC.sign.position].forEach(([x]) => {
      expect(Math.abs(x)).toBeLessThan(shell.width / 2);
    });
  });
});
