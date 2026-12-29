type ViewLimits = {
  pitch: number;
  maxYaw: number;
  vertical: [number, number];
  zoom: [number, number];
};

/** 둘러보기와 물건에 초점을 맞추는 전환을 함께 진행합니다. 방마다 허용 각도와 거리가 다릅니다. */
export const createRoomFocus = ({ pitch, maxYaw, vertical, zoom }: ViewLimits) => {
  const goal = { yaw: 0, pitch, zoom: 1 };
  const look = { ...goal, focus: 0 };
  /** 입력을 누적하되 벽과 가구 너머로 카메라가 지나가지 않게 제한합니다. */
  const aim = (turn: number, tilt: number, factor: number) => {
    goal.yaw = Math.max(-maxYaw, Math.min(maxYaw, goal.yaw + turn));
    goal.pitch = Math.max(vertical[0], Math.min(vertical[1], goal.pitch + tilt));
    goal.zoom = Math.max(zoom[0], Math.min(zoom[1], goal.zoom * factor));
  };
  /** 중간에 대상을 닫아도 현재 자세에서 이어지고 마지막 한 프레임까지 반영합니다. */
  const step = (dt: number, reduced: boolean, focused: boolean) => {
    const focus = Number(focused);
    if (
      look.yaw === goal.yaw &&
      look.pitch === goal.pitch &&
      look.zoom === goal.zoom &&
      look.focus === focus
    )
      return false;
    const ease = reduced ? 1 : 1 - Math.exp(-12 * dt);
    const blend = (v: number, end: number) =>
      Math.abs(end - v) < 0.0002 || reduced ? end : v + (end - v) * ease;
    look.yaw = blend(look.yaw, goal.yaw);
    look.pitch = blend(look.pitch, goal.pitch);
    look.zoom = blend(look.zoom, goal.zoom);
    look.focus = blend(look.focus, focus);
    return true;
  };
  return { aim, look, step };
};
