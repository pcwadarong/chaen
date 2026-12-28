import type { Walker } from '@/entities/walker/model/walk';
import { DESK } from '@/widgets/project-lab/model/lab-walk';

export const LAB_ENTRY = { z: 1.58, pitch: 0.061 };
type Look = { pitch: number; yaw: number; zoom: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const unit = (v: number) => Math.min(1, Math.max(0, v));

/** 멀리서는 방의 중앙을, 가까이서는 캐릭터를 따라갑니다. 책상에선 현재 시선을 보관한 채 슬롯을 향합니다. */
export const resolveLabView = (
  walker: Pick<Walker, 'x' | 'y' | 'z'>,
  aspect: number,
  look: Look,
  desk: number,
) => {
  const narrow = unit((1.48 - aspect) / 0.93);
  const follow = Math.max(
    unit((look.zoom - 1) / 1.05),
    unit((look.pitch - 0.2) / 0.41),
    unit((walker.z - 2) / 2.4),
    unit(Math.abs(look.yaw) / 0.68),
  );
  // 세로 화면에선 입구 오른쪽에서 비스듬히 보아 경통과 컴퓨터를 한 화면에 넣습니다.
  const portrait = unit((0.85 - aspect) / 0.39);
  const distance = (10.95 + 1.84 * narrow + 3.05 * portrait) / look.zoom;
  const deskDistance =
    (DESK.scale * Math.max(7.94, 8.36 / aspect)) / (2 * Math.tan((33 * Math.PI) / 360));
  return {
    x: mix(walker.x * mix(0.17 + 0.68 * narrow, 1, follow), DESK.x - DESK.scale * 1.41, desk),
    y: mix(mix(2.51, 0.69, follow) + walker.y * 0.94, DESK.y + DESK.scale * 1.95, desk),
    z: mix(mix(-0.4 + walker.z * 0.24, walker.z, follow), DESK.z + DESK.scale * 0.95, desk),
    fov: mix(39 + narrow * 2, 33, desk),
    distance: mix(distance, deskDistance, desk),
    yaw: mix(look.yaw + 0.425 * portrait * (1 - follow), -0.038, desk),
    pitch: mix(look.pitch + 0.04 * narrow * (1 - follow), 0.35, desk),
  };
};
