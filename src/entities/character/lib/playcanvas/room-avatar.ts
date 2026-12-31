import type { AppBase, Entity, Material, RenderComponent } from 'playcanvas';

import { AVATAR_SCALE } from '@/entities/character/lib/avatar-motion';
import { createAvatar } from '@/entities/character/lib/playcanvas/avatar';
import type { ClosetMeshOptions } from '@/entities/character/lib/playcanvas/closet-mesh';
import { createPortraitCamera } from '@/entities/scene/model/playcanvas/portrait-camera';
import type { Portrait } from '@/entities/scene/model/portrait';
import { createFigure } from '@/entities/walker/model/playcanvas/create-figure';
import type { Walker, WalkPace } from '@/entities/walker/model/walk';

type RoomAvatarOptions = ClosetMeshOptions & {
  app: AppBase;
  camera: Entity;
  canvas: HTMLCanvasElement;
  fallbackMaterial: Material;
  invalidate: () => void;
  pace: WalkPace;
  scale?: number;
  signal: AbortSignal;
  walker: Walker;
};

/** 정지 중에는 그리지 않는 방에서도 착장을 다 읽거나 편집을 끝낸 직후 위치와 그림자를 갱신합니다. */
export const createRoomAvatar = ({
  app,
  camera,
  canvas,
  walker,
  pace,
  signal,
  invalidate,
  fallbackMaterial,
  scale = AVATAR_SCALE,
  ...options
}: RoomAvatarOptions) => {
  const avatar = createAvatar(app, pace, { scale, ...options });
  const portraitCamera = createPortraitCamera(app, canvas, camera, walker, undefined, avatar.root);
  let fallback: ReturnType<typeof createFigure> | undefined;
  let editing = false;
  let allowFallback = false;
  /** 느린 연결에서도 캐릭터 없이 오래 걷지 않도록 대체 모델을 허용합니다. */
  const refresh = () => {
    if (signal.aborted) return;
    allowFallback = true;
    invalidate();
  };
  const timeout = setTimeout(refresh, 2000);
  void avatar.restore().then(() => {
    clearTimeout(timeout);
    refresh();
  });
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timeout);
      avatar.dispose();
    },
    { once: true, capture: true },
  );

  return {
    /** 같은 캔버스에서 편집할 때만 장면의 이동과 카메라 제어를 잠시 멈춥니다. */
    preview: (portrait: Portrait | undefined, reduced: boolean) => {
      if (portraitCamera(portrait) && portrait?.live) {
        editing = true;
        if (fallback) fallback.root.enabled = false;
        avatar.preview(portrait.live, walker, camera, reduced);
        return true;
      }
      if (editing) {
        editing = false;
        // 취소한 옷이 바뀐 뒤 정지한 방의 그림자도 다시 그립니다.
        void avatar.restore().then(refresh);
        invalidate();
      }
      return false;
    },
    /** 책상이나 전시물에 다가가면 두 모델 모두 같은 기준으로 숨깁니다. */
    pose: (delta: number, reduced: boolean, visible = true) => {
      const shown = avatar.walk(walker, delta, reduced);
      avatar.root.enabled = visible && shown;
      const needed = visible && allowFallback && !shown;
      if (needed && !fallback) {
        fallback = createFigure(app, fallbackMaterial, pace.run.speed);
        const ratio = scale / AVATAR_SCALE;
        fallback.root.setLocalScale(ratio, ratio, ratio);
        for (const part of fallback.root.findComponents('render') as RenderComponent[]) {
          if (options.layer !== undefined) part.layers = [options.layer];
          part.castShadows = options.castShadows ?? true;
        }
        app.root.addChild(fallback.root);
      }
      if (fallback) {
        fallback.root.enabled = needed;
        if (needed) fallback.pose(walker, delta, reduced);
      }
    },
  };
};
