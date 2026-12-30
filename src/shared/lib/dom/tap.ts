/** 처음 누른 자리에서 이 거리(CSS 픽셀)를 벗어나면 탭 대신 드래그로 봅니다. */
export const TAP_DISTANCE = 6;

type Point = Pick<PointerEvent, 'clientX' | 'clientY' | 'pointerId'>;

/** 캔버스와 HTML 배경이 같은 기준으로 한 손가락 탭을 판별합니다. 포인터를 잃거나 멀어지면 시작점으로 돌아와도 탭이 아닙니다. */
export const createTapTracker = () => {
  let start: Point | null = null;

  /** 취소되었거나 다른 조작에 넘어간 포인터를 놓습니다. */
  const cancel = () => {
    start = null;
  };
  /** 주 포인터의 왼쪽 버튼만 기록하고 두 번째 손가락이 닿으면 기존 탭도 취소합니다. */
  const down = (event: Point & Pick<PointerEvent, 'button' | 'isPrimary'>) => {
    start = event.isPrimary && event.button === 0 ? event : null;
  };
  /** 시작점을 벗어난 첫 프레임부터 드래그를 허용합니다. */
  const move = (event: Point) => {
    if (
      start?.pointerId === event.pointerId &&
      Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > TAP_DISTANCE
    )
      cancel();
  };
  /** 이동 이벤트 없이 놓은 경우에도 마지막 좌표를 확인하고 한 번만 탭을 돌려줍니다. */
  const up = (event: Point) => {
    move(event);
    if (start?.pointerId !== event.pointerId) return false;
    cancel();
    return true;
  };
  return {
    down,
    move,
    up,
    cancel,
    get pending() {
      return start !== null;
    },
  };
};
