import { type AppBase, Entity } from 'playcanvas';

import {
  AVATAR_SCALE,
  benchLift,
  type BenchPose,
  createAvatarMotion,
} from '@/entities/character/lib/avatar-motion';
import { createStairPose } from '@/entities/character/lib/closet-gait';
import { createWardrobe } from '@/entities/character/lib/closet-rig';
import {
  type ClosetMeshOptions,
  createClosetMesh,
} from '@/entities/character/lib/playcanvas/closet-mesh';
import { type Look, openLook } from '@/entities/character/model/closet';
import type { LivePortrait } from '@/entities/scene/model/portrait';
import type { Walker, WalkPace } from '@/entities/walker/model/walk';

/**
 * 이동과 편집에 같은 캐릭터를 씁니다. 장면의 최종 배율을 모델과 보폭에 한 번씩 적용합니다.
 * 장면을 열 때 restore로 저장한 착장을 읽고, 닫을 때 dispose로 로딩과 렌더링을 끝냅니다.
 */
export const createAvatar = (
  app: AppBase,
  pace: WalkPace,
  { scale = AVATAR_SCALE, ...options }: ClosetMeshOptions & { scale?: number } = {},
) => {
  const root = new Entity('avatar', app);
  root.setLocalScale(scale, scale, scale);
  app.root.addChild(root);
  const wardrobe = createWardrobe({ pace, scale });
  const mesh = createClosetMesh(app, root, options);
  root.enabled = false;
  const motion = createAvatarMotion(pace);
  let stairs: ReturnType<typeof createStairPose> | undefined;
  let disposed = false;
  let revision = 0;
  let shown = false;
  let editing = false;
  let request: LivePortrait['request'];
  let dirty = false;
  let lastTime = -Infinity;
  let lastYaw = 0;
  let waving = false;

  /** 바뀐 파츠만 올리고 동작 줄이기 상태에서도 새 착장을 한 번 그립니다. */
  const wear = () => {
    mesh.wear(wardrobe.models);
    shown = true;
    dirty = true;
    app.renderNextFrame = true;
  };

  /** 옷을 빠르게 바꾸거나 로딩 중 닫아도 마지막 선택만 GPU에 올립니다. */
  const apply = async (look: Look, live?: LivePortrait, onAccessory?: () => void) => {
    const ticket = ++revision;
    const pending = live?.request;
    /** 마을에 입장한 뒤 도착한 장식은 현재 자세에 붙이고 그림자도 새로 그립니다. */
    const load = () =>
      onAccessory
        ? wardrobe.apply(look, () => {
            if (ticket !== revision) return;
            wear();
            onAccessory();
          })
        : wardrobe.apply(look);
    try {
      try {
        await load();
      } catch (error) {
        // 첫 진입에서 일시적으로 실패한 파일만 한 번 더 받습니다. 편집기는 직접 재시도할 수 있습니다.
        if (shown || pending || ticket !== revision) throw error;
        await new Promise(resolve => setTimeout(resolve, 500));
        if (ticket !== revision) return;
        await load();
      }
      if (ticket !== revision || pending !== live?.request) return;
      wear();
    } catch {
      if (ticket !== revision || pending !== live?.request) return;
      if (pending) {
        pending.failed();
      } else {
        // 저장한 착장을 읽지 못한 상태로 다른 모습이 노출되지 않게 합니다.
        root.enabled = false;
        shown = false;
      }
      return;
    }
    pending?.ready();
  };

  /** 편집 취소나 재입장 시 저장한 옷을 한 번만 다시 입힙니다. */
  const restore = async (onAccessory?: () => void) => {
    if (disposed) return;
    editing = false;
    request = undefined;
    await apply(openLook(), undefined, onAccessory);
  };

  // 장면이 먼저 닫혀도 그래픽 장치가 살아 있는 동안 텍스처를 정리합니다.
  // AbortSignal의 리스너 호출 순서는 브라우저마다 다를 수 있습니다.
  root.once('destroy', () => {
    disposed = true;
    revision++;
    mesh.dispose();
    wardrobe.dispose();
  });

  return {
    root,
    restore,
    /** 장면에서 계산한 발의 위상과 위치를 따라갑니다. 아직 표시할 수 없으면 false를 돌려줍니다. */
    walk: (walker: Walker, delta: number, reduced: boolean, bench?: BenchPose) => {
      if (disposed) return false;
      if (editing) void restore();
      if (!shown) return false;
      root.enabled = true;
      const height = bench ? benchLift(bench, scale) : 0;
      root.setPosition(walker.x, walker.y + height, walker.z);
      root.setEulerAngles(0, (walker.heading * 180) / Math.PI, 0);
      const { clip, time } = bench ?? motion(walker, delta, reduced);
      wardrobe.pose(clip, time, delta);
      if (
        Math.abs(walker.incline) > 0.01 &&
        (clip === 'walk' || clip === 'jog' || clip === 'run')
      ) {
        stairs ??= createStairPose(wardrobe.models[0].root);
        stairs.apply(clip === 'walk' ? time : time * 1.5, walker.incline);
        mesh.sync();
        stairs.restore();
      } else mesh.sync();
      return true;
    },
    /** 편집 중에는 카메라를 바라보고 새로 고른 착장이나 인사 동작을 보여 줍니다. */
    preview: (live: LivePortrait, walker: Walker, camera: Entity, reduced: boolean) => {
      if (disposed) return;
      if (!editing) {
        editing = true;
        dirty = true;
      }
      if (live.request && live.request !== request) {
        request = live.request;
        void apply(request.look, live);
      }
      if (!shown) return;
      const now = performance.now() / 1000;
      const elapsed = now - live.waveAt;
      const wave = elapsed < wardrobe.waveLength;
      const view = camera.getPosition();
      const yaw = Math.atan2(view.x - walker.x, view.z - walker.z) - live.yaw;
      if (
        !dirty &&
        lastYaw === yaw &&
        waving === wave &&
        ((reduced && !wave) || now - lastTime < 1 / 30)
      )
        return;
      lastYaw = yaw;
      lastTime = now;
      dirty = false;
      waving = wave;
      root.enabled = true;
      root.setPosition(walker.x, walker.y, walker.z);
      root.setEulerAngles(0, (yaw * 180) / Math.PI, 0);
      wardrobe.pose(wave ? 'wave' : 'idle', wave ? elapsed : reduced ? 0 : now);
      mesh.sync();
      app.renderNextFrame = true;
    },
    /** 늦게 도착하는 착장도 무효화하고 장면과 캐시에서 모델을 제거합니다. */
    dispose: () => {
      if (!disposed) root.destroy();
    },
  };
};
