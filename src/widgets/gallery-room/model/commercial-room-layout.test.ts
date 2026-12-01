/* @vitest-environment node */

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import {
  clampPan,
  clampYaw,
  clampZoom,
  COMMERCIAL_CAMERA,
  COMMERCIAL_SLOTS,
  fitArtwork,
  hangWorks,
  moveOnFloor,
  resistYaw,
  resolveCutDistance,
  resolveFocusDistance,
  resolveNextIndex,
  resolveOverviewDistance,
} from '@/widgets/gallery-room/model/commercial-room-layout';

const createItems = (count: number): GalleryRoomItem[] =>
  Array.from({ length: count }, (_, index) => ({
    aspect: 1,
    description: '',
    fullSrc: '',
    id: String(index),
    period: '',
    title: '',
    thumbSrc: '',
    wallSrc: '',
  }));

const TAN = Math.tan((COMMERCIAL_CAMERA.fov * Math.PI) / 360);

describe('hangWorks', () => {
  it('작품이 자리보다 적으면, 앞자리부터 순서대로 걸고 나머지 자리는 비워야 한다', () => {
    const works = hangWorks(createItems(3));

    expect(works.map(({ item }) => item.id)).toEqual(['0', '1', '2']);
    expect(works.map(({ slot }) => slot.id)).toEqual(
      COMMERCIAL_SLOTS.slice(0, 3).map(({ id }) => id),
    );
  });

  it('작품이 자리보다 많으면, 자리 수만큼만 걸어야 한다', () => {
    expect(hangWorks(createItems(40))).toHaveLength(24);
  });

  it('자리가 여러 개면, 이름이 겹치지 않아야 한다', () => {
    expect(new Set(COMMERCIAL_SLOTS.map(({ id }) => id)).size).toBe(24);
  });
});

describe('fitArtwork', () => {
  it.each([0.2, 0.7, 1, 1.6, 5])(
    '작품 비율이 %s이면, 자르지 않고 액자 안에 넣어야 한다',
    aspect => {
      COMMERCIAL_SLOTS.forEach(slot => {
        const { height, width } = fitArtwork(slot, aspect);

        expect(width / height).toBeCloseTo(aspect);
        expect(width).toBeLessThan(slot.width);
        expect(height).toBeLessThan(slot.height);
      });
    },
  );
});

describe('카메라', () => {
  it.each([0.51, 1, 1.81])('화면 비율이 %s이면, 정면 시점에 액자 전체가 들어와야 한다', aspect => {
    COMMERCIAL_SLOTS.forEach(slot => {
      const distance = resolveFocusDistance(slot, aspect);

      expect(distance * TAN).toBeGreaterThan(slot.height / 2);
      expect(distance * TAN * aspect).toBeGreaterThan(slot.width / 2);
      expect(resolveCutDistance(slot, distance)).toBeLessThan(distance);
    });
  });

  it.each([0.45, 1, 1.81])(
    '화면 비율이 %s이고 카메라와 액자 사이에 파티션이 있으면, 파티션까지 걷어내야 한다',
    aspect => {
      const right = COMMERCIAL_SLOTS.filter(({ id }) => id.startsWith('right'));

      right.forEach(slot => {
        const distance = resolveFocusDistance(slot, aspect);
        const partitionDistance = distance - (slot.position[0] - 1.84);

        if (partitionDistance > 0)
          expect(resolveCutDistance(slot, distance)).toBeGreaterThan(partitionDistance + 0.35);
      });
    },
  );

  it('화면이 세로로 길면, 방의 폭 대신 높이에 맞춰 다가가야 한다', () => {
    expect(resolveOverviewDistance(0.51, 1) * TAN).toBeCloseTo(2.95);
    expect(resolveOverviewDistance(1.81, 1) * TAN * 1.81).toBeCloseTo(4.25);
  });

  it('두 배로 확대하면, 거리가 절반이 되어야 한다', () => {
    expect(resolveOverviewDistance(1, 2)).toBeCloseTo(resolveOverviewDistance(1, 1) / 2);
  });

  it('범위를 벗어나 옮기거나 확대하면, 한계에서 멈춰야 한다', () => {
    expect(clampPan(9, -9)).toEqual({ x: 2.6, z: -2.2 });
    expect(clampZoom(100)).toBe(2.6);
    expect(clampZoom(0)).toBe(0.72);
  });
});

describe('둘러보기', () => {
  it('한계 안에서 돌리면, 손가락이 움직인 만큼 그대로 따라가야 한다', () => {
    expect(resistYaw(0.3)).toBeCloseTo(0.3);
    expect(resistYaw(-0.3)).toBeCloseTo(-0.3);
  });

  it('한계를 넘겨 돌리면, 조금만 더 따라가고 손을 떼면 한계로 돌아와야 한다', () => {
    const { maxYaw } = COMMERCIAL_CAMERA;

    expect(resistYaw(3)).toBeGreaterThan(maxYaw);
    expect(resistYaw(3)).toBeLessThan(maxYaw + 0.09);
    expect(clampYaw(3)).toBe(maxYaw);
    expect(clampYaw(-3)).toBe(-maxYaw);
  });

  it('돌린 채로 앞으로 가면, 방의 앞뒤가 아니라 보고 있는 쪽으로 가야 한다', () => {
    const { x, z } = moveOnFloor({ x: 0, z: 0 }, 0, -1, Math.PI / 6);

    expect(x).toBeCloseTo(-0.5);
    expect(z).toBeCloseTo(-Math.cos(Math.PI / 6));
  });
});

describe('resolveNextIndex', () => {
  it('방에서 첫 작품의 이전을 고르면, 전체 시점으로 돌아가야 한다', () => {
    expect(resolveNextIndex(0, -1, { isArtworkOpen: false, itemCount: 5 })).toBe(-1);
  });

  it('감상 중에 첫 작품의 이전을 고르면, 그대로 있어야 한다', () => {
    expect(resolveNextIndex(0, -1, { isArtworkOpen: true, itemCount: 5 })).toBe(0);
  });

  it('자리보다 작품이 많으면, 방에서는 마지막 자리에서 멈추고 감상 중에는 계속 넘어가야 한다', () => {
    expect(resolveNextIndex(23, 1, { isArtworkOpen: false, itemCount: 30 })).toBe(23);
    expect(resolveNextIndex(23, 1, { isArtworkOpen: true, itemCount: 30 })).toBe(24);
  });
});
