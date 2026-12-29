/** 이 거리(CSS 픽셀) 안에서 손을 떼면 소품이나 작품을 누른 것으로 봅니다. */
export const TAP_DISTANCE = 6;

/** 마을과 실내에서 키를 1초 동안 누를 때의 회전각(라디안)과 줌 배율의 자연로그입니다. */
export const KEY_TURN_SPEED = 1.9;
export const KEY_ZOOM_SPEED = 1.1;

/** 화면 높이만큼 끌었을 때 기기에 관계없이 같은 각도만큼 돕니다. */
export const dragRadians = (pixels: number, height: number) =>
  (pixels * Math.PI * 1.1) / Math.max(1, height);

/** 휠 입력을 CSS 픽셀로 맞춰 줌 배율로 바꿉니다. 1보다 크면 다가갑니다. */
export const wheelFactor = (event: WheelEvent, height: number) => {
  const unit =
    event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? height
        : 1;
  return Math.exp(-event.deltaY * unit * 0.0015);
};

/** 다가가는 키입니다. 자판마다 자리가 달라, 자리가 아닌 글자로 찾습니다. */
const KEY_ZOOMS: Record<string, number> = { '+': 1, '-': -1, '=': 1, _: -1 };

/** 걷는 중과 작품을 보는 중에 같은 확대·축소 키를 받습니다. */
export const zoomKey = (key: string) => KEY_ZOOMS[key] ?? 0;
