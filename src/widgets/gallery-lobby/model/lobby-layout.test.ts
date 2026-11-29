/* @vitest-environment node */

import {
  createLobbyLayout,
  resolveLobbyDistance,
} from '@/widgets/gallery-lobby/model/lobby-layout';

const CASES = [0, 1, 2, 3].flatMap(count => [[count, false] as const, [count, true] as const]);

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
    '가게가 %s개이면(세로 화면: %s), 모든 건물이 화면 폭에 들어오는 거리여야 한다',
    (count, isTall) => {
      const aspect = isTall ? 0.5 : 1.6;
      const { span } = createLobbyLayout(count, isTall);
      const distance = resolveLobbyDistance(span, aspect);

      expect(2 * Math.tan((38 * Math.PI) / 360) * aspect * distance).toBeGreaterThanOrEqual(
        span - 0.001,
      );
    },
  );
});
