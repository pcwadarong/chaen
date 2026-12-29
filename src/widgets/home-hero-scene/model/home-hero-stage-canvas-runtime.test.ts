/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';

import { SCENE_VIEWPORT_MODE } from '@/entities/scene/model/breakpointConfig';
import { resolveHomeHeroStageCanvasRuntime } from '@/widgets/home-hero-scene/model/home-hero-stage-canvas-runtime';

describe('resolveHomeHeroStageCanvasRuntime', () => {
  it('stacked viewport에서는 낮은 DPR, 그림자 비활성, OrbitControls 줌 활성 preset을 반환해야 한다', () => {
    const runtime = resolveHomeHeroStageCanvasRuntime({
      isSequenceActive: false,
      sceneViewportMode: SCENE_VIEWPORT_MODE.stacked,
    });

    expect(runtime.renderQuality).toEqual({
      dpr: [1, 1.25],
      enableOutlineComposer: false,
      shadows: false,
    });
    expect(runtime.shouldEnableOrbitZoom).toBe(true);
    expect(runtime.areOrbitControlsEnabled).toBe(true);
  });

  it('wide viewport에서는 full wide 품질과 outline preset을 유지해야 한다', () => {
    const runtime = resolveHomeHeroStageCanvasRuntime({
      isSequenceActive: false,
      sceneViewportMode: SCENE_VIEWPORT_MODE.wide,
    });

    expect(runtime.renderQuality).toEqual({
      dpr: [1, 2],
      enableOutlineComposer: true,
      shadows: true,
    });
    expect(runtime.shouldEnableOrbitZoom).toBe(false);
  });

  it('wide viewport에서 스크롤 시퀀스가 진행 중이면 OrbitControls를 잠가야 한다', () => {
    const runtime = resolveHomeHeroStageCanvasRuntime({
      isSequenceActive: true,
      sceneViewportMode: SCENE_VIEWPORT_MODE.wide,
    });

    expect(runtime.areOrbitControlsEnabled).toBe(false);
  });
});
