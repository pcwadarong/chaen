type SwipeInput = { deltaX: number; deltaY: number; durationMs: number };

const MIN_DISTANCE = 44;
const MAX_DURATION_MS = 400;
const HORIZONTAL_RATIO = 1.8;

/**
 * 손가락의 움직임이 작품을 넘기는 빠른 가로 밀기인지 판별합니다.
 * 천천히 끌거나 세로로 움직이면 둘러보기나 스크롤이므로 넘기지 않습니다.
 *
 * @returns 왼쪽으로 밀면 다음(`1`), 오른쪽으로 밀면 이전(`-1`), 아니면 `null`
 */
export const resolveSwipeStep = ({ deltaX, deltaY, durationMs }: SwipeInput): -1 | 1 | null => {
  if (durationMs > MAX_DURATION_MS) return null;
  if (Math.abs(deltaX) < MIN_DISTANCE) return null;
  if (Math.abs(deltaX) < Math.abs(deltaY) * HORIZONTAL_RATIO) return null;

  return deltaX < 0 ? 1 : -1;
};
