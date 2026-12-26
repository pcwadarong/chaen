/* @vitest-environment node */

import { SCENE_VIEWPORT_MODE } from '@/entities/scene/model/breakpointConfig';
import {
  getContactSceneRenderQuality,
  getHomeHeroSceneRenderQuality,
  resolveScenePixelRatio,
} from '@/entities/scene/model/scene-render-quality';

describe('getHomeHeroSceneRenderQuality', () => {
  it('stacked viewport에서는 홈 히어로 렌더 비용을 낮춰야 한다', () => {
    expect(
      getHomeHeroSceneRenderQuality({
        sceneViewportMode: SCENE_VIEWPORT_MODE.stacked,
      }),
    ).toEqual({
      dpr: [1, 1.25],
      enableOutlineComposer: false,
      shadows: false,
    });
  });

  it('wide viewport에서는 홈 히어로 풀 품질을 유지해야 한다', () => {
    expect(
      getHomeHeroSceneRenderQuality({
        sceneViewportMode: SCENE_VIEWPORT_MODE.wide,
      }),
    ).toEqual({
      dpr: [1, 2],
      enableOutlineComposer: true,
      shadows: true,
    });
  });
});

describe('getContactSceneRenderQuality', () => {
  it('desktopMax 미만 contact viewport에서는 contact scene DPR 상한을 낮춰야 한다', () => {
    expect(
      getContactSceneRenderQuality({
        viewportWidth: 1100,
      }),
    ).toEqual({
      dpr: [1, 1.35],
      enableOutlineComposer: false,
      shadows: true,
    });
  });

  it('넓은 desktop contact viewport에서는 contact scene 품질 상한을 조금 더 높여야 한다', () => {
    expect(
      getContactSceneRenderQuality({
        viewportWidth: 1440,
      }),
    ).toEqual({
      dpr: [1, 1.5],
      enableOutlineComposer: false,
      shadows: true,
    });
  });
});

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
