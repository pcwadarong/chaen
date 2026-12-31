import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { speedOf, type Walker, type WalkPace } from '@/entities/walker/model/walk';

/** 기본 단발 기준 키 1.09인 원본을 마을의 약 1.4m에 맞춥니다. 발 이동량도 같은 배율을 씁니다. */
export const AVATAR_SCALE = 1.28;

export type BenchPose = { clip: 'bench_down' | 'bench_sit' | 'bench_up'; time: number };
export const BENCH_DOWN_SECONDS = 23 / 24;
export const BENCH_UP_SECONDS = 21 / 24;

/**
 * 벤치 전용 클립의 기본 청바지와 좌판이 만나는 높이는 배율 적용 전 0.347입니다.
 * 뒤로 물러나는 움직임은 클립에 들어 있으므로, 양발이 뜨는 구간에만 높이 차이를 더합니다.
 */
export const benchLift = ({ clip, time }: BenchPose, scale: number) => {
  const phase =
    clip === 'bench_sit'
      ? 1
      : clip === 'bench_down'
        ? time / BENCH_DOWN_SECONDS
        : 1 - time / BENCH_UP_SECONDS;
  const t = Math.min(1, Math.max(0, (phase - 0.2) / 0.55));
  return (SEAT_HEIGHT - 0.347 * scale) * t * t * (3 - 2 * t);
};

type Pose = { clip: 'idle' | 'walk' | 'jog' | 'run' | 'jump' | 'land'; time: number };

// 24fps 점프 클립에서 8프레임에 발이 떨어지고 13프레임에 정점을 지납니다.
// 마지막 키에 도착하면 다시 준비 자세로 돌아가므로 긴 낙하 때도 그 직전에 멈춥니다.
const AIR_SPEED = 5.4;
const AIR_END = 18 / 24 - 0.001;

/** 장면의 물리 시계로 모든 착장의 같은 발, 같은 자세를 찾습니다. time은 클립 안의 초입니다. */
export const createAvatarMotion = (pace: WalkPace) => {
  let idleTime = 0;
  let moving = false;
  let running = false;
  let jogging = false;
  return (walker: Walker, delta: number, reduced: boolean): Pose => {
    if (!walker.isGrounded) {
      const speed = Math.max(-1, Math.min(1, walker.velocity.y / AIR_SPEED));
      return { clip: 'jump', time: Math.min(AIR_END, (13 - speed * 5) / 24) };
    }
    const speed = speedOf(walker);
    // 출발·가속 기준보다 멈춤·감속 기준을 낮춰 경계에서 두 자세가 번갈아 나오지 않게 합니다.
    moving = speed > (moving ? 0.12 : 0.2);
    jogging = speed > pace.walk.speed * (jogging ? 1.08 : 1.23);
    running = speed > pace.jog.speed * (running ? 1.1 : 1.2);
    if (moving) {
      // 마을의 발소리는 π/2부터 π마다 납니다. GLB는 첫 프레임에 왼발이 닿고 반 주기 뒤 오른발이 닿습니다.
      const phase = (walker.gait / (2 * Math.PI) + 0.75) % 1;
      if (!jogging) return { clip: 'walk', time: phase };
      return { clip: running ? 'run' : 'jog', time: phase * (16 / 24) };
    }
    // 이동 중 착지하면 두 발이 붙은 채 미끄러지지 않게 바로 걸음을 이어갑니다.
    if (!reduced && walker.landed < 13 / 24) return { clip: 'land', time: walker.landed };
    idleTime = reduced ? 0 : (idleTime + delta) % 3;
    return { clip: 'idle', time: idleTime };
  };
};
