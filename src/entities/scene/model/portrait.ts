import type { Look } from '@/entities/character/model/closet';

/** 마을에서 화면을 그리는 쪽이 편집 선택을 실제 모델에 입힌 후에만 저장을 허용합니다. */
export type LivePortrait = {
  request?: { look: Look; ready: () => void; failed: () => void };
  yaw: number;
  waveAt: number;
};

/** 편집 영역의 위치와 보이는 월드 높이를 장면의 카메라에 전합니다. */
export type Portrait = {
  live?: LivePortrait;
  frame?: {
    layer?: HTMLElement;
    bounds: DOMRectReadOnly;
    zoom: number;
    height: number;
    cy: number;
  };
};

/** 전신일 때 발 위치를 유지하고 얼굴을 당기면 눈높이로 중심을 옮깁니다. */
export const portraitFrame = (bounds: DOMRectReadOnly, zoom: number, layer?: HTMLElement) => {
  const aspect = bounds.width / bounds.height;
  const full = Math.max(1.55, 0.94 / aspect);
  const height = full + (Math.max(0.76, 0.83 / aspect) - full) * zoom;
  const cy = full * 0.34 * (1 - zoom) + 0.88 * zoom;
  return { bounds, zoom, height, cy, layer };
};
