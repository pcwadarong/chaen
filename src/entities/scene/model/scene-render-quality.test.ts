/* @vitest-environment node */

import { resolveScenePixelRatio } from '@/entities/scene/model/scene-render-quality';

describe('resolveScenePixelRatio', () => {
  it('휴대폰처럼 작은 화면이면, 기기의 배율이 높아도 1.75까지만 그려야 한다', () => {
    expect(resolveScenePixelRatio({ height: 844, width: 390 }, 3)).toBe(1.75);
  });

  it('화면이 넓으면, 그리는 화소가 상한을 넘지 않게 배율을 낮춰야 한다', () => {
    const size = { height: 1080, width: 1920 };
    const ratio = resolveScenePixelRatio(size, 2);

    expect(ratio).toBeLessThan(1.75);
    expect(size.height * size.width * ratio ** 2).toBeLessThanOrEqual(1024 * 1366 * 1.5 ** 2 + 1);
  });

  it('화면이 아주 크거나 아직 크기를 모르면, 1보다 작거나 끝없는 배율이 되지 않아야 한다', () => {
    expect(resolveScenePixelRatio({ height: 2160, width: 3840 }, 2)).toBe(1);
    expect(resolveScenePixelRatio({ height: 0, width: 0 }, 2)).toBe(1.75);
  });
});
