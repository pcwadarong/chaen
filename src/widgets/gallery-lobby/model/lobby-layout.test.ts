/* @vitest-environment node */

import {
  createLobbyLayout,
  resolveLobbyDistance,
} from '@/widgets/gallery-lobby/model/lobby-layout';

const CASES = [0, 1, 2, 3, 4].flatMap(count => [[count, false] as const, [count, true] as const]);

describe('createLobbyLayout', () => {
  it.each(CASES)(
    '열린 가게가 %s개이면(세로 화면: %s), 그 수만큼만 놓고 서로 겹치지 않아야 한다',
    (count, isTall) => {
      const { shopXs } = createLobbyLayout(count, isTall);

      expect(shopXs).toHaveLength(count);
      shopXs.slice(1).forEach((x, index) => {
        expect(x - shopXs[index]).toBeGreaterThanOrEqual(4.9);
      });
    },
  );
});

describe('resolveLobbyDistance', () => {
  it.each(CASES)(
    '가게가 %s개이면(세로 화면: %s), 앞으로 나온 매표소까지 화면 폭에 들어와야 한다',
    (count, isTall) => {
      const aspect = isTall ? 0.5 : 1.6;
      const { booth, edges, shopXs } = createLobbyLayout(count, isTall);
      const distance = resolveLobbyDistance(edges, aspect);
      const visibleHalfWidthAt = (z: number) =>
        Math.tan((38 * Math.PI) / 360) * aspect * (distance - z);

      shopXs.forEach(x => {
        expect(visibleHalfWidthAt(0)).toBeGreaterThanOrEqual(Math.abs(x) + 2.3);
      });
      expect(visibleHalfWidthAt(booth.z + 0.8)).toBeGreaterThanOrEqual(Math.abs(booth.x) + 1.55);
    },
  );
});
