import { BoundingBox, type CameraComponent, Ray, Vec3 } from 'playcanvas';

import { createTapTracker } from '@/shared/lib/dom/tap';
import { heightAt } from '@/widgets/village/model/village-ground';
import { GUIDE_SIGN } from '@/widgets/village/model/village-map';

/** 안내판을 누른 때만 읽습니다. 카메라를 돌리는 드래그와 두 손가락 확대는 제외합니다. */
export const bindGuideSign = (
  canvas: HTMLCanvasElement,
  lens: CameraComponent,
  signal: AbortSignal,
  canRead: () => boolean,
  read: () => void,
) => {
  const { x, z, halfX, top } = GUIDE_SIGN;
  const bounds = new BoundingBox(
    new Vec3(x, heightAt(x, z) + top / 2, z),
    new Vec3(halfX + 0.04, top / 2, 0.28),
  );
  const tap = createTapTracker();
  /** 캔버스 안에서 누른 자리로 광선을 쏴 판과 기둥의 범위를 확인합니다. */
  const hit = (event: PointerEvent) => {
    if (!canRead()) return false;
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left,
      py = event.clientY - rect.top;
    const origin = lens.screenToWorld(px, py, 0.15);
    return bounds.intersectsRay(
      new Ray(origin, lens.screenToWorld(px, py, 2).sub(origin).normalize()),
    );
  };
  canvas.addEventListener(
    'pointerdown',
    e => {
      if (hit(e)) tap.down(e);
      else tap.cancel();
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    e => {
      tap.move(e);
      if (!e.buttons && e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : '';
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    e => {
      if (tap.up(e) && hit(e)) read();
    },
    { signal },
  );
  canvas.addEventListener('pointercancel', tap.cancel, { signal });
  canvas.addEventListener('lostpointercapture', tap.cancel, { signal });
};
