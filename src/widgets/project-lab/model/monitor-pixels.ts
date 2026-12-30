export const DOTS = { width: 56, height: 28 } as const;
const COLOR_STEP = 255 / 7;

/** 원본의 가로세로 비를 유지하면서 도트 격자 안에 그림 전체를 배치합니다. */
export const fitCover = (width: number, height: number) => {
  const scale = Math.min(DOTS.width / width, DOTS.height / height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return {
    x: Math.floor((DOTS.width - w) / 2),
    y: Math.floor((DOTS.height - h) / 2),
    width: w,
    height: h,
  };
};

/** 축소하면서 흐려진 색을 살리고, 비슷한 색을 채널별 여덟 단계로 묶어 넓은 면을 만듭니다. 알파는 건드리지 않습니다. */
export const tintPixels = (rgba: Uint8ClampedArray) => {
  for (let i = 0; i < rgba.length; i += 4) {
    const luma = rgba[i] * 0.24 + rgba[i + 1] * 0.64 + rgba[i + 2] * 0.12;
    for (let j = i; j < i + 3; j++) {
      const color = luma + (rgba[j] - luma) * 1.15;
      rgba[j] = Math.round(((color - 128) * 1.12 + 128) / COLOR_STEP) * COLOR_STEP;
    }
  }
};
