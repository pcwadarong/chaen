import type { DrawTexture } from '@/shared/lib/three/use-canvas-texture';

/**
 * 가운데가 밝고 가장자리로 갈수록 부드럽게 사라지는 원을 그립니다.
 */
export const createFalloffDraw =
  (centerY: number): DrawTexture =>
  (context, width, height) => {
    context.fillStyle = '#000000';
    context.fillRect(0, 0, width, height);
    const gradient = context.createRadialGradient(
      width / 2,
      height * centerY,
      0,
      width / 2,
      height / 2,
      width / 2,
    );

    for (let step = 0; step <= 10; step += 1) {
      const ratio = step / 10;
      const level = Math.round(255 * (1 - ratio) ** 2 * (1 + 2 * ratio));
      gradient.addColorStop(ratio, `rgb(${level}, ${level}, ${level})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  };

/** 바닥에 드리운 물건 그림자와 둥글게 번지는 빛입니다. */
export const drawContactShadow = createFalloffDraw(0.5);
