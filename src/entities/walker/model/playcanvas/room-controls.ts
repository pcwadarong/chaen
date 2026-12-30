import { type AppBase, type CameraComponent, Ray } from 'playcanvas';

import { dragRadians, KEY_TURN_SPEED, KEY_ZOOM_SPEED } from '@/entities/walker/model/camera-input';
import { listenLook } from '@/entities/walker/model/listen-look';
import type { RoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';
import { type RoomProp, stepRoomProps } from '@/entities/walker/model/playcanvas/room-motion';
import { createRoomFocus } from '@/entities/walker/model/room-focus';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { createTapTracker } from '@/shared/lib/dom/tap';

export type RoomActions = { lamps: RoomLamps; props: readonly RoomProp[] };
type Controls<T> = RoomActions & {
  app: AppBase;
  canvas: HTMLCanvasElement;
  lens: CameraComponent;
  signal: AbortSignal;
  input: WalkInputSource;
  limits: Parameters<typeof createRoomFocus>[0];
  isCovered: () => boolean;
  mode: () => 'walk' | 'desk' | 'station';
  pick: (ray: Ray) => T | undefined;
  onPick: (target: T) => void;
  onMiss?: (ray: Ray) => void;
};

/** 조명과 소품, 방 고유의 작업 대상을 같은 광선으로 고릅니다. 드래그와 두 손가락 확대는 누르기로 처리하지 않습니다. */
export const bindRoomControls = <T extends string | number>({
  app,
  canvas,
  lens,
  signal,
  input,
  limits,
  isCovered,
  mode,
  lamps,
  props,
  pick,
  onPick,
  onMiss,
}: Controls<T>) => {
  const focus = createRoomFocus(limits);
  const canLook = () => mode() === 'walk' && !isCovered();
  const stopLook = listenLook(canvas, {
    onDrag: (x, y) => {
      if (canLook())
        focus.aim(-dragRadians(x, canvas.clientHeight), dragRadians(y, canvas.clientHeight), 1);
    },
    onZoom: factor => {
      if (canLook()) focus.aim(0, 0, factor);
    },
  });
  signal.addEventListener('abort', stopLook, { once: true });
  const tap = createTapTracker();
  /** 관측대처럼 큰 선택 영역이 전구를 덮을 수 있어 작은 스위치부터 확인합니다. */
  const hit = (event: PointerEvent, miss?: (ray: Ray) => void) => {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left,
      y = event.clientY - bounds.top;
    const origin = lens.screenToWorld(x, y, 0.05);
    const ray = new Ray(origin, lens.screenToWorld(x, y, 2).sub(origin).normalize());
    const context = mode();
    if (context !== 'station') {
      const bulb = lamps.pick(ray);
      if (bulb !== undefined && (context === 'walk' || bulb === 0)) return () => lamps.toggle(bulb);
    }
    const target = pick(ray);
    if (target !== undefined) return () => onPick(target);
    if (context === 'walk') {
      const prop = props.find(prop => prop.bounds.intersectsRay(ray));
      if (prop) return prop.touch;
    }
    miss?.(ray);
  };
  canvas.addEventListener(
    'pointerdown',
    event => {
      if (isCovered()) tap.cancel();
      else tap.down(event);
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    event => {
      if (isCovered()) return;
      tap.move(event);
      if (!event.buttons && event.pointerType === 'mouse')
        canvas.style.cursor = hit(event) ? 'pointer' : 'grab';
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    event => {
      if (tap.up(event) && !isCovered()) hit(event, onMiss)?.();
    },
    { signal },
  );
  canvas.addEventListener('pointercancel', tap.cancel, { signal });
  canvas.addEventListener('lostpointercapture', tap.cancel, { signal });
  /** 소품만 움직이면 시점과 캐릭터는 갱신하지 않습니다. 숨겨진 방은 호출하는 쪽에서 멈춥니다. */
  const update = (dt: number, reduced: boolean) => {
    if (isCovered()) tap.cancel();
    else if (mode() === 'walk') {
      const keys = input.readLook();
      if (keys.turn || keys.zoom)
        focus.aim(keys.turn * KEY_TURN_SPEED * dt, 0, Math.exp(keys.zoom * KEY_ZOOM_SPEED * dt));
    }
    lamps.update(dt, reduced);
    if (stepRoomProps(props, dt, reduced)) app.renderNextFrame = true;
    return focus.step(dt, reduced, mode() !== 'walk');
  };
  return { look: focus.look, update, actions: { lamps, props } };
};
