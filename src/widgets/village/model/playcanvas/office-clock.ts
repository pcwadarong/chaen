import type { GraphNode } from 'playcanvas';

/**
 * 사무실 벽시계를 방문자의 현지 시각에 맞춥니다. 바늘의 회전축은 장면을 만들 때 한 번만 찾습니다.
 * 탭을 다시 열면 그동안 흐른 시간을 더하지 않고 현재 시각을 읽습니다.
 *
 * @param root 마을 외관을 붙인 장면의 루트입니다.
 * @returns 화면에 마을이 보이는 동안 기존 업데이트 루프에서 호출할 함수입니다.
 */
export const createOfficeClock = (root: GraphNode) => {
  const hourHand = root.findByName('office-hour');
  const minuteHand = root.findByName('office-minute');
  let lastMinute: number | undefined;

  return () => {
    if (!hourHand || !minuteHand) return;
    const now = Date.now();
    const minute = Math.floor(now / 60_000);
    if (minute === lastMinute) return;
    lastMinute = minute;

    // 모델의 두 바늘은 12시 방향입니다. 정면에서 시계 방향은 Z축의 음의 회전입니다.
    const local = new Date(now);
    const minutes = local.getMinutes();
    const hours = local.getHours() % 12;
    hourHand.setLocalEulerAngles(0, 0, -(hours * 30 + minutes * 0.5));
    minuteHand.setLocalEulerAngles(0, 0, -minutes * 6);
  };
};
