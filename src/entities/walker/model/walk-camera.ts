/** 로비에서 걸을 때 쓰는 기준 구도입니다. 거리는 주시점부터 카메라까지, 각도는 라디안입니다. */
export const WALK_CAMERA = {
  distance: 7.4,
  ahead: 0.8,
  above: 1.2,
  side: { landscape: 0.68, portrait: 0.9 },
  pitch: (11 * Math.PI) / 180,
  fov: { landscape: 40, portrait: 50 },
} as const;

/**
 * 책상으로 다가가도 카메라와 인물의 거리는 일정합니다.
 * 직접 확대하면 시선을 인물의 중심으로 옮겨 발이 화면 밖으로 나가지 않게 합니다.
 */
export const roomWalkView = (
  walker: { x: number; z: number },
  aspect: number,
  look: { pitch: number; yaw: number; zoom: number },
) => {
  const { above, ahead, distance, fov } = WALK_CAMERA;
  const follow = Math.min(1, Math.max(0, look.zoom - 1, Math.abs(look.yaw) / 0.5));
  const side = aspect < 1 ? WALK_CAMERA.side.portrait : WALK_CAMERA.side.landscape;
  return {
    x: walker.x * (side + (1 - side) * follow),
    y: above - 0.45 * follow,
    z: walker.z - ahead * (1 - follow),
    pitch: look.pitch,
    yaw: look.yaw,
    distance: distance / look.zoom,
    fov: aspect < 1 ? fov.portrait : fov.landscape,
  };
};
