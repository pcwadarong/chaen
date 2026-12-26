type Size = { height: number; width: number };

/** 위아래 차이가 이보다 크면 막대가 아니라 키보드가 올라온 것입니다. */
const MAX_BAR_HEIGHT = 220;
/** 좌우 차이가 이보다 크면 화면을 나눠 쓰는 중입니다. */
const MAX_SIDE_WIDTH = 160;

/**
 * 장면을 브라우저 막대 뒤까지 채우려고 위와 아래로 각각 더 그릴 높이입니다.
 *
 * 막대가 위아래에 얼마씩 나뉘는지는 알 수 없어, 양쪽을 막대 높이의 합만큼 키웁니다.
 * 좌우는 `viewport-fit=cover`가 이미 화면 끝까지 채워 키우지 않습니다.
 *
 * @param screen 기기의 화면 크기입니다. 돌려도 값이 그대로인 브라우저가 있어 긴 변과 짧은 변으로만 씁니다.
 * @param viewport 막대에 가리지 않는 화면의 크기입니다.
 * @returns CSS 픽셀입니다. 키보드가 올라왔거나 화면을 나눠 쓰는 중이면 0입니다.
 */
export const resolveSceneBleed = (screen: Size, viewport: Size) => {
  const long = Math.max(screen.width, screen.height);
  const short = Math.min(screen.width, screen.height);
  const isTall = viewport.height > viewport.width;
  const barHeight = (isTall ? long : short) - viewport.height;
  const sideWidth = (isTall ? short : long) - viewport.width;

  if (barHeight <= 0 || barHeight > MAX_BAR_HEIGHT || sideWidth > MAX_SIDE_WIDTH) return 0;

  return Math.round(barHeight);
};

/**
 * 캔버스가 세로로 커진 만큼 세로 시야각을 늘립니다. 원래 보이던 자리의 구도는 그대로입니다.
 *
 * @param fov 원래 세로 시야각(도)입니다.
 * @param scale 캔버스의 높이가 보이는 높이의 몇 배인지입니다.
 * @returns 늘린 세로 시야각(도)입니다. 각도에 배율을 그냥 곱하면 가장자리가 어긋납니다.
 */
export const widenFov = (fov: number, scale: number) =>
  (Math.atan(Math.tan((fov * Math.PI) / 360) * scale) * 360) / Math.PI;
