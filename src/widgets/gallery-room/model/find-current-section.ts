type Span = { top: number };

/** 화면 위에서 이만큼 내려온 곳에 있는 묶음을 보고 있는 것으로 봅니다. */
const READING_LINE = 0.35;

/**
 * 지금 보고 있는 묶음을 찾습니다.
 * 끝에 가까워지면 기준선도 바닥으로 내려가, 마지막 묶음이 짧아도 차례가 옵니다.
 *
 * @param spans 화면 위쪽을 0으로 본 묶음의 자리입니다. 위에서부터 순서대로입니다.
 * @param viewportHeight 화면 높이입니다.
 * @param remaining 끝까지 더 내릴 수 있는 거리입니다.
 * @param scrolled 이미 내린 거리입니다. 0이면 늘 첫 묶음입니다.
 * @returns 묶음의 순번입니다.
 */
export const findCurrentSection = (
  spans: readonly Span[],
  viewportHeight: number,
  remaining: number,
  scrolled: number,
): number => {
  if (scrolled <= 0) return 0;

  const travel = viewportHeight * (1 - READING_LINE);
  const line = viewportHeight - Math.min(travel, Math.max(0, remaining));
  const passed = spans.filter(({ top }) => top <= line).length;

  return Math.max(0, passed - 1);
};
