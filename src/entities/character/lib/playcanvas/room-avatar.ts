import type { AppBase, Entity } from 'playcanvas';

import { createAvatar } from '@/entities/character/lib/playcanvas/avatar';
import type { ClosetMeshOptions } from '@/entities/character/lib/playcanvas/closet-mesh';
import { createPortraitCamera } from '@/entities/scene/model/playcanvas/portrait-camera';
import type { Portrait } from '@/entities/scene/model/portrait';
import type { Walker, WalkPace } from '@/entities/walker/model/walk';

type RoomAvatarOptions = ClosetMeshOptions & {
  app: AppBase;
  camera: Entity;
  canvas: HTMLCanvasElement;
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
  ...options
}: RoomAvatarOptions) => {
  const avatar = createAvatar(app, pace, options);
  const portraitCamera = createPortraitCamera(app, canvas, camera, walker, undefined, avatar.root);
  let editing = false;
  /** 착장 응답이 늦어도 이미 닫은 방은 갱신하지 않습니다. */
  const refresh = () => {
    if (!signal.aborted) invalidate();
  };
  void avatar.restore().then(refresh);
  signal.addEventListener('abort', avatar.dispose, { once: true, capture: true });

  return {
    /** 캐릭터가 실제로 보이는 프레임에만 발밑 그늘을 그립니다. */
    get visible() {
      return avatar.root.enabled;
    },
    /** 같은 캔버스에서 편집할 때만 장면의 이동과 카메라 제어를 잠시 멈춥니다. */
    preview: (portrait: Portrait | undefined, reduced: boolean) => {
      if (portraitCamera(portrait) && portrait?.live) {
        editing = true;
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
    /** 착장이 준비되고 책상이나 전시물에 가려지지 않을 때만 캐릭터를 표시합니다. */
    pose: (delta: number, reduced: boolean, visible = true) => {
      const shown = avatar.walk(walker, delta, reduced);
      avatar.root.enabled = visible && shown;
    },
  };
};
