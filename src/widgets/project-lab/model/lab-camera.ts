import type { Walker } from '@/entities/walker/model/walk';
import { DESK, DESKTOP, LAB_DOORWAY } from '@/widgets/project-lab/model/lab-walk';

export const LAB_ENTRY = { z: 1.58, pitch: 0.061 };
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
  const narrow = unit((1.48 - aspect) / 0.93);
  /** 입구에서 문간까지 걸어온 정도입니다. */
  const leaving = unit((walker.z - LAB_ENTRY.z) / (LAB_DOORWAY.from - LAB_ENTRY.z));
  const follow = Math.max(
    unit((look.zoom - 1) / 1.05),
    unit((look.pitch - 0.2) / 0.41),
    // 끝까지 따라가면 문간 앞의 어두운 바깥이 화면을 채워, 문간이 보일 만큼만 다가갑니다.
    0.3 * leaving,
    unit(Math.abs(look.yaw) / 0.68),
  );
  // 세로 화면에선 입구 오른쪽에서 비스듬히 보아 경통과 컴퓨터를 한 화면에 넣습니다.
  // 문간으로 갈수록 정면으로 돌립니다. 비스듬한 채로 두면 뒤로 걸을 때 문간 옆으로 빗나갑니다.
  const portrait = unit((0.85 - aspect) / 0.39);
  // 입구와 계단에서는 망원경 전체를 담고 책상으로 걸어갈 때만 작아지는 인물을 따라갑니다.
  const toward = unit(
    (LAB_ENTRY.z - walker.z) / (LAB_ENTRY.z - (DESK.z + 3.3 * DESK.scale + 0.72)),
  );
  const across = unit(1 + 5 * DESK.scale - Math.abs(walker.x - DESK.x));
  const progress = toward * across;
  const approach = progress * progress * (3 - 2 * progress) * (1 - follow);
  const distance = ((10.95 + 1.84 * narrow + 3.05 * portrait) * (1 - 0.21 * approach)) / look.zoom;
  // 근접 시 가로 화면에는 브라운관부터 꺼내기 버튼까지, 세로 화면에는 본체 양쪽 여백까지 담습니다.
  const t = monitor * monitor * (3 - 2 * monitor);
  const deskHeight = mix(Math.max(7.94, 8.36 / aspect), Math.max(4.86, 4.58 / aspect), t);
  const deskDistance = (DESKTOP.scale * deskHeight) / (2 * Math.tan((33 * Math.PI) / 360));
  return {
    x: mix(
      walker.x * mix(0.17 + 0.68 * narrow, 1, follow),
      DESKTOP.x - DESKTOP.scale * 1.41 * (1 - t),
      desk,
    ),
    y: mix(
      mix(2.51, 0.69, follow) - 0.48 * approach + walker.y * 0.94,
      DESKTOP.y + DESKTOP.scale * mix(1.95, 2.8, t),
      desk,
    ),
    z: mix(
      mix(-0.4 + walker.z * 0.24, walker.z, follow),
      DESKTOP.z + DESKTOP.scale * mix(0.95, 0.219, t),
      desk,
    ),
    fov: mix(39 + narrow * 2, 33, desk),
    distance: mix(distance, deskDistance, desk),
    yaw: mix(look.yaw + 0.425 * portrait * (1 - follow) * (1 - leaving), -0.038, desk),
    pitch: mix(look.pitch + 0.04 * narrow * (1 - follow), mix(0.35, 0.115, t), desk),
  };
};
