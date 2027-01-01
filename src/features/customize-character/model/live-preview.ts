import type { Look } from '@/entities/character/model/closet';
import { type Portrait, portraitFrame } from '@/entities/scene/model/portrait';

/** 마을에서는 입력과 화면 영역만 전달합니다. 모델과 카메라는 같은 PlayCanvas 장면에 남습니다. */
export const createLivePreview = (surface: HTMLElement, portrait: Portrait) => {
  const { live } = portrait;
  let zoom = 0;
  let animation = 0;
  const measure = () => {
    const bounds = surface.getBoundingClientRect();
    if (bounds.width && bounds.height) portrait.frame = portraitFrame(bounds, zoom);
  };
  const observer = new ResizeObserver(measure);
  observer.observe(surface);
  measure();
  return {
    apply: (look: Look) =>
      new Promise<void>((ready, failed) => {
        live.request?.failed();
        live.request = { look, ready, failed };
      }),
    rotate: (angle: number) => {
      live.yaw += angle;
    },
    wave: () => {
      live.waveAt = performance.now() / 1000;
    },
    focus: (face: boolean) => {
      cancelAnimationFrame(animation);
      const from = zoom;
      const to = Number(face);
      if (from === to) return;
      const start = performance.now();
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const adjust = () => {
        const p = calm ? 1 : Math.min(1, (performance.now() - start) / 360);
        zoom = from + (to - from) * p * p * (3 - 2 * p);
        measure();
        if (p < 1) animation = requestAnimationFrame(adjust);
      };
      adjust();
    },
    dispose: () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      live.request?.failed();
      live.request = undefined;
      portrait.frame = undefined;
    },
  };
};
