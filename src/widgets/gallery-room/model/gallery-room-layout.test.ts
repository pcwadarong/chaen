/* @vitest-environment node */

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import {
  createGalleryRoomLayout,
  GALLERY_ROOM,
  getLoadedFrameIndexes,
  resolveCameraStop,
} from '@/widgets/gallery-room/model/gallery-room-layout';

const createItems = (aspects: number[]): GalleryRoomItem[] =>
  aspects.map((aspect, index) => ({
    aspect,
    description: '',
    fullSrc: '',
    id: String(index),
    period: '',
    slotId: null,
    title: '',
    thumbSrc: '',
    wallSrc: '',
  }));

const ASPECTS = [0.4, 3, 1, 2, 0.7, 1.5, 4, 1];

describe('createGalleryRoomLayout', () => {
  it.each([1, 2, 3, 4, 8, 50])('작품이 %s점이면, 고른 순서대로 모두 걸어야 한다', count => {
    const items = createItems(Array.from({ length: count }, (_, i) => ASPECTS[i % 8]));
    const { frames } = createGalleryRoomLayout(items);

    expect(frames.map(({ item }) => item?.id)).toEqual(items.map(({ id }) => id));
  });

  it.each([1, 2, 3])('작품이 %s점이면, 모두 정면 벽에 걸어야 한다', count => {
    const { frames } = createGalleryRoomLayout(createItems(ASPECTS.slice(0, count)));

    expect(frames.every(({ rotationY }) => rotationY === 0)).toBe(true);
  });

  it.each([3, 8, 50])('작품이 %s점이면, 같은 벽의 액자가 겹치지 않아야 한다', count => {
    const { frames } = createGalleryRoomLayout(
      createItems(Array.from({ length: count }, (_, i) => ASPECTS[i % 8])),
    );

    for (const rotationY of [0, Math.PI / 2, -Math.PI / 2]) {
      const ranges = frames
        .filter(frame => frame.rotationY === rotationY)
        .map(({ position: [x, , z], width }) => {
          const center = rotationY === 0 ? x : z;
          return [center - width / 2, center + width / 2];
        })
        .sort(([left], [right]) => left - right);

      ranges.slice(1).forEach(([start], index) => {
        expect(start).toBeGreaterThan(ranges[index][1]);
      });
    }
  });

  it('작품이 많으면, 옆벽의 액자는 정면 쪽 창과 소품 자리를 침범하지 않아야 한다', () => {
    const { depth, frames } = createGalleryRoomLayout(
      createItems(Array.from({ length: 40 }, (_, i) => ASPECTS[i % 8])),
    );

    frames
      .filter(({ rotationY }) => rotationY !== 0)
      .forEach(({ position: [, , z], width }) => {
        expect(z - width / 2).toBeGreaterThanOrEqual(-depth + GALLERY_ROOM.endBayDepth - 0.001);
        expect(z + width / 2).toBeLessThanOrEqual(0.001);
      });
  });

  it('작품 비율이 극단적이어도, 액자는 작품 비율을 유지해야 한다', () => {
    createGalleryRoomLayout(createItems(ASPECTS)).frames.forEach(frame => {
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
    const { depth, frames } = createGalleryRoomLayout(createItems(ASPECTS));

    frames.forEach(frame => {
      const [x, , z] = resolveCameraStop(frame, viewportAspect, depth).position;
      expect(Math.abs(x)).toBeLessThan(GALLERY_ROOM.halfWidth);
      expect(z).toBeLessThan(GALLERY_ROOM.frontZ);
      expect(z).toBeGreaterThan(-depth);
    });
  });
});

describe('getLoadedFrameIndexes', () => {
  const { frames } = createGalleryRoomLayout(
    createItems(Array.from({ length: 50 }, (_, i) => ASPECTS[i % 8])),
  );

  it('입구에 서 있으면, 양쪽 벽의 첫 액자와 정면 벽의 그림이 올라와 있어야 한다', () => {
    const loaded = getLoadedFrameIndexes(frames, -1);

    expect(loaded.has(0)).toBe(true);
    expect(loaded.has(49)).toBe(true);
    frames.forEach(({ rotationY }, index) => {
      if (rotationY === 0) expect(loaded.has(index)).toBe(true);
    });
  });

  it.each([-1, 0, 10, 25, 49])(
    '%s번 작품을 볼 때, 그 작품은 있고 전체를 올리지는 않아야 한다',
    index => {
      const loaded = getLoadedFrameIndexes(frames, index);

      if (index >= 0) expect(loaded.has(index)).toBe(true);
      expect(loaded.size).toBeLessThanOrEqual(15);
    },
  );
});
