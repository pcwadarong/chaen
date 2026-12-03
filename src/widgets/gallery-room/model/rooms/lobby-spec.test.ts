/* @vitest-environment node */

import { existsSync } from 'node:fs';
import path from 'node:path';

import { GALLERY_SHOWN_HALL_IDS } from '@/entities/gallery/model/halls';
import { listTexturePaths } from '@/widgets/gallery-room/model/named-textures';
import {
  resolveRoomLighting,
  resolveRoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import { ROOM_TIMES } from '@/widgets/gallery-room/model/room-spec';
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

  it.each(ROOM_TIMES)('%s에 받는 파일이, 모두 public에 있어야 한다', time => {
    const { scene } = LOBBY_SPEC;
    const lighting = resolveRoomLighting(scene.lighting, time);
    const files = [
      scene.assets.model,
      ...listTexturePaths(resolveRoomTexturePaths(scene.assets, lighting)),
    ];

    expect(lighting.window).toBeDefined();
    files.forEach(file => {
      expect(existsSync(path.join(process.cwd(), 'public', file))).toBe(true);
    });
  });

  it('창밖 판은 지붕 틈으로 보이지 않게, 옆벽 높이보다 솟지 않아야 한다', () => {
    const { backdrop, bounds } = LOBBY_SPEC.scene;

    backdrop.forEach(({ height, imageHeight, position }) => {
      expect(position[1] + height / 2).toBeLessThanOrEqual(bounds.height + 1e-9);
      expect(height).toBeLessThan(imageHeight ?? height);
    });
  });

  it('간판과 안내판의 글자는, 어느 언어에서나 같은 영어여야 한다', () => {
    expect(LOBBY_SPEC.booth.sign.text).toBe('TICKET');
    expect(LOBBY_SPEC.sign.text).toBe('Galleries 01–03 ↑');
  });

  it('높은 창은 양쪽 옆벽 너머에 하나씩, 방 안을 보고 서야 한다', () => {
    const { backdrop, bounds } = LOBBY_SPEC.scene;
    const [left, right] = backdrop;

    expect(left.position[0]).toBeLessThan(bounds.left);
    expect(right.position[0]).toBeGreaterThan(bounds.right);
    expect(Math.sin(left.rotationY)).toBeCloseTo(1);
    expect(Math.sin(right.rotationY)).toBeCloseTo(-1);
  });
});
