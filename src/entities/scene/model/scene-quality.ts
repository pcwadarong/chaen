import type { AppBase } from 'playcanvas';
import { useSyncExternalStore } from 'react';

import { resolveScenePixelRatio } from '@/entities/scene/model/scene-render-quality';

/** 화질 단계입니다. 좋은 것부터입니다. */
export const SCENE_QUALITIES = ['high', 'medium', 'low'] as const;
export type SceneQuality = (typeof SCENE_QUALITIES)[number];

/** 단계마다 CSS 픽셀 하나에 그리는 화소 배율의 상한입니다. */
const PIXEL_RATIO_CAP: Record<SceneQuality, number> = { high: 1.75, medium: 1.25, low: 1 };

/** 이보다 느리면 걷기가 끊겨 보입니다. 저전력 모드의 iPhone은 늘 30fps라, 그보다 조금 낮게 둡니다. */
const ENOUGH_FPS = 27;
/** 다시 올리려면 이만큼 나와야 합니다. 두 단계를 오가지 않게 벌려 둡니다. */
const SMOOTH_FPS = 50;
const WINDOW_SECONDS = 3;
/** 시작하거나 단계를 바꾼 직후에는 셰이더 준비로 어느 기기나 느려서 세지 않습니다. */
const SETTLE_SECONDS = 5;
const SLOW_WINDOWS = 3;
const SMOOTH_WINDOWS = 6;
/** 다시 올린 단계가 이만큼 버티면 자리 잡은 것으로 봅니다. */
const HOLD_WINDOWS = 2;

const stepFrom = (quality: SceneQuality, by: -1 | 1): SceneQuality | undefined =>
  SCENE_QUALITIES[SCENE_QUALITIES.indexOf(quality) + by];

/**
 * 그린 프레임을 세어 느리면 단계를 내리고, 부드러워지면 다시 올립니다.
 * 다시 올린 단계에서 곧바로 또 느려지면 그 단계로는 더 올리지 않습니다.
 *
 * @param start 처음 그리는 단계입니다.
 * @param change 단계가 바뀔 때 부릅니다.
 * @returns 그린 프레임마다 지난 시간(초)을 알리는 `tick`과, 세던 것을 버리는 `reset`입니다.
 */
export const watchFrames = (start: SceneQuality, change: (quality: SceneQuality) => void) => {
  let now = start;
  let ceiling: SceneQuality = SCENE_QUALITIES[0];
  let probing: SceneQuality | undefined;
  let settling = SETTLE_SECONDS;
  let seconds = 0;
  let frames = 0;
  let slow = 0;
  let smooth = 0;
  let held = 0;

  const reset = () => {
    settling = SETTLE_SECONDS;
    seconds = 0;
    frames = 0;
    slow = 0;
    smooth = 0;
    held = 0;
  };
  const moveTo = (quality: SceneQuality) => {
    now = quality;
    reset();
    change(quality);
  };

  return {
    reset,
    tick: (delta: number) => {
      if (settling > 0) {
        settling -= delta;
        return;
      }
      seconds += delta;
      frames += 1;
      if (seconds < WINDOW_SECONDS) return;
      const fps = frames / seconds;
      seconds = 0;
      frames = 0;

      if (fps < ENOUGH_FPS) {
        slow += 1;
        smooth = 0;
        held = 0;
        const lower = stepFrom(now, 1);
        if (slow < SLOW_WINDOWS || !lower) return;
        if (probing === now) ceiling = lower;
        probing = undefined;
        moveTo(lower);
        return;
      }

      slow = 0;
      if (probing === now) {
        held += 1;
        if (held >= HOLD_WINDOWS) probing = undefined;
      }
      const higher = stepFrom(now, -1);
      if (fps < SMOOTH_FPS || !higher || now === ceiling) {
        smooth = 0;
        return;
      }
      smooth += 1;
      if (smooth < SMOOTH_WINDOWS) return;
      probing = higher;
      moveTo(higher);
    },
  };
};

type QualityState = {
  /** 참이면 프레임을 보고 스스로 바꿉니다. */
  isAuto: boolean;
  /** 지금 그리는 단계입니다. */
  quality: SceneQuality;
};

const STORAGE_KEY = 'scene_quality_v1';
const SERVER_STATE: QualityState = { isAuto: true, quality: 'high' };

const isQuality = (value: unknown): value is SceneQuality =>
  SCENE_QUALITIES.some(quality => quality === value);

/** 지난번에 정한 화질을 읽습니다. 저장소를 막은 브라우저에서는 처음 값으로 시작합니다. */
const readStored = (): QualityState => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as {
      isAuto?: unknown;
      quality?: unknown;
    } | null;

    return isQuality(stored?.quality)
      ? { isAuto: stored.isAuto !== false, quality: stored.quality }
      : SERVER_STATE;
  } catch {
    return SERVER_STATE;
  }
};

let state: QualityState | undefined;
const listeners = new Set<() => void>();

/** 지금의 화질입니다. 처음 읽을 때 저장한 값을 불러옵니다. */
const getState = () => (state ??= readStored());

const setState = (next: QualityState) => {
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 저장하지 못해도 이번 방문에는 그대로 씁니다.
  }
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

/** 화질을 자동으로 둘지 정합니다. 끄면 지금 단계에 머뭅니다. */
export const setSceneQualityAuto = (isAuto: boolean) => setState({ ...getState(), isAuto });

/** 화질을 직접 고릅니다. 자동은 꺼집니다. */
export const pickSceneQuality = (quality: SceneQuality) => setState({ isAuto: false, quality });

/** 설정 창이 보여 줄 화질입니다. */
export const useSceneQuality = () => useSyncExternalStore(subscribe, getState, () => SERVER_STATE);

/**
 * 장면을 고른 화질로 그립니다. 크기나 단계가 바뀌면 화소 배율을 다시 정하고, 자동이면 프레임을 셉니다.
 *
 * @param app 그리는 앱입니다.
 * @param canvas 그리는 캔버스입니다.
 * @param signal 떠나면 모두 그칩니다.
 * @param onChange 배율이 바뀐 뒤 부릅니다. 멈춰 있는 장면도 다시 그리게 합니다.
 */
export const followSceneQuality = (
  app: AppBase,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  onChange?: () => void,
) => {
  const root = document.documentElement;
  let watched: boolean | undefined;
  let watch: ReturnType<typeof watchFrames> | undefined;

  /** 캔버스의 크기와 화질에 맞춰 배율을 정합니다. */
  const fit = () => {
    const { quality } = getState();
    app.graphicsDevice.maxPixelRatio = Math.min(
      PIXEL_RATIO_CAP[quality],
      resolveScenePixelRatio(
        { height: canvas.clientHeight, width: canvas.clientWidth },
        window.devicePixelRatio,
      ),
    );
    // 느린 기기에서는 장면 위에 얹은 유리의 흐림도 끕니다(`scene-glass.ts`).
    root.dataset.sceneQuality = quality;
    app.renderNextFrame = true;
    onChange?.();
  };
  const follow = () => {
    const { isAuto, quality } = getState();
    if (watched !== isAuto) {
      watched = isAuto;
      watch = isAuto
        ? watchFrames(quality, next => setState({ isAuto: true, quality: next }))
        : undefined;
    }
    fit();
  };

  /** 멈춰 있을 때는 그리지 않아 빨라 보입니다. 바로 앞 프레임을 그렸을 때만 셉니다. */
  let isDrawn = false;
  app.on('postrender', () => {
    isDrawn = true;
  });
  app.on('update', (delta: number) => {
    if (isDrawn) watch?.tick(delta);
    isDrawn = false;
  });

  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);
  const unsubscribe = subscribe(follow);
  // 가려진 동안에는 브라우저가 프레임을 줄입니다.
  document.addEventListener('visibilitychange', () => watch?.reset(), { signal });
  signal.addEventListener(
    'abort',
    () => {
      resizeObserver.disconnect();
      unsubscribe();
      delete root.dataset.sceneQuality;
    },
    { once: true },
  );
  follow();
};
