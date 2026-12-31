import type { Walker } from '@/entities/walker/model/walk';
import { roomWalkView, WALK_CAMERA } from '@/entities/walker/model/walk-camera';
import { DESKTOP, LAB_DOORWAY } from '@/widgets/project-lab/model/lab-walk';

export const LAB_ENTRY = { z: 1.58, pitch: WALK_CAMERA.pitch };
type Look = { pitch: number; yaw: number; zoom: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const unit = (v: number) => Math.min(1, Math.max(0, v));

/** 디스켓을 다 읽은 뒤에만 모니터로 다가갑니다. 도중에 꺼내면 현재 위치에서 꽂이로 돌아옵니다. */
export const stepMonitorFocus = (focus: number, loaded: boolean, dt: number, reduced: boolean) =>
  reduced ? Number(loaded) : unit(focus + (loaded ? dt : -dt) / 0.45);

/** 걸을 때의 시선을 보관한 채 책상 전체를 바라보고, 디스켓을 읽으면 브라운관을 향합니다. */
export const resolveLabView = (
  walker: Pick<Walker, 'x' | 'y' | 'z'>,
  aspect: number,
  look: Look,
  desk: number,
  monitor = 0,
) => {
  const walk = roomWalkView(walker, aspect, look);
  // 사용자가 직접 축소하면 천장의 망원경까지 담습니다. 문간에서는 이동 방향을 유지합니다.
  const leaving = unit((walker.z - LAB_ENTRY.z) / (LAB_DOORWAY.from - LAB_ENTRY.z));
  const wide = unit((1 - look.zoom) / 0.5) * (1 - leaving);
  const portrait = unit((0.85 - aspect) / 0.39);
  // 근접 시 가로 화면에는 브라운관부터 꺼내기 버튼까지, 세로 화면에는 본체 양쪽 여백까지 담습니다.
  const t = monitor * monitor * (3 - 2 * monitor);
  const deskHeight = mix(Math.max(7.94, 8.36 / aspect), Math.max(4.86, 4.58 / aspect), t);
  const deskDistance = (DESKTOP.scale * deskHeight) / (2 * Math.tan((33 * Math.PI) / 360));
  return {
    x: mix(walk.x, DESKTOP.x - DESKTOP.scale * 1.41 * (1 - t), desk),
    y: mix(walk.y + walker.y + 1.31 * wide, DESKTOP.y + DESKTOP.scale * mix(1.95, 2.8, t), desk),
    z: mix(walk.z, DESKTOP.z + DESKTOP.scale * mix(0.95, 0.219, t), desk),
    fov: mix(walk.fov, 33, desk),
    distance: mix(walk.distance, deskDistance, desk),
    yaw: mix(walk.yaw + 0.425 * portrait * wide, -0.038, desk),
    pitch: mix(Math.max(0.025, walk.pitch - 0.13 * wide), mix(0.35, 0.115, t), desk),
  };
};
