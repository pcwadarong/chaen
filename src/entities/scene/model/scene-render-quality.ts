/** 한 프레임에 그릴 화소의 상한입니다. iPad Pro 13형을 1.5배로 그리는 양입니다. */
const MAX_SCENE_PIXELS = 1024 * 1366 * 1.5 ** 2;
const MAX_SCENE_PIXEL_RATIO = 1.75;

/**
 * 화면을 꽉 채우는 장면의 화소 배율입니다. 화면이 넓으면 낮춰, 큰 모니터에서도 그리는 양이 비슷합니다.
 *
 * @param size 캔버스의 크기(CSS 픽셀)입니다.
 * @param devicePixelRatio 기기의 화소 배율입니다.
 * @returns 1 이상 1.75 이하의 배율입니다.
 */
export const resolveScenePixelRatio = (
  { height, width }: { height: number; width: number },
  devicePixelRatio: number,
) =>
  Math.max(
    1,
    Math.min(
      MAX_SCENE_PIXEL_RATIO,
      devicePixelRatio,
      Math.sqrt(MAX_SCENE_PIXELS / Math.max(1, height * width)),
    ),
  );
