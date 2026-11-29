/* @vitest-environment node */

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import {
  createGalleryRoomLayout,
  GALLERY_ROOM,
  resolveCameraStop,
} from '@/widgets/gallery-room/model/gallery-room-layout';

const createItems = (aspects: number[]): GalleryRoomItem[] =>
  aspects.map((aspect, index) => ({
    aspect,
    category: '',
    client: '',
    description: '',
    fullSrc: '',
    id: String(index),
    medium: '',
    period: '',
    title: '',
    wallSrc: '',
  }));

describe('createGalleryRoomLayout', () => {
  it('작품이 많으면, 같은 벽의 액자가 겹치지 않고 모두 방 안에 있어야 한다', () => {
    const { depth, frames } = createGalleryRoomLayout(createItems([0.4, 3, 1, 2, 0.7, 1.5, 4, 1]));

    for (const side of [-1, 1]) {
      const wall = frames.filter(frame => Math.sign(frame.position[0]) === side);
      wall.forEach((frame, index) => {
        const next = wall[index + 1];
        expect(frame.position[2] - frame.width / 2).toBeGreaterThan(-depth);
        if (next) {
          expect(frame.position[2] - frame.width / 2).toBeGreaterThan(
            next.position[2] + next.width / 2,
          );
        }
      });
    }
  });

  it('작품 비율이 극단적이어도, 액자는 작품 비율을 유지해야 한다', () => {
    createGalleryRoomLayout(createItems([0.3, 5])).frames.forEach(frame => {
      expect(frame.width / frame.height).toBeCloseTo(frame.item?.aspect ?? 0);
    });
  });

  it('작품이 없으면, 선택할 수 없는 빈 액자를 걸어야 한다', () => {
    const { frames } = createGalleryRoomLayout([]);

    expect(frames.length).toBeGreaterThan(0);
    expect(frames.every(frame => frame.item === null)).toBe(true);
  });
});

describe('resolveCameraStop', () => {
  it.each([0.45, 1, 2.2])('화면 비율이 %s이어도, 카메라는 방 안에 있어야 한다', viewportAspect => {
    const { frames } = createGalleryRoomLayout(createItems([3, 0.4]));

    frames.forEach(frame => {
      const [x] = resolveCameraStop(frame, viewportAspect).position;
      expect(Math.abs(x)).toBeLessThan(GALLERY_ROOM.halfWidth);
    });
  });
});
