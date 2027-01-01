import {
  BENCH_DOWN_SECONDS,
  BENCH_UP_SECONDS,
  type BenchPose,
} from '@/entities/character/lib/avatar-motion';
import { shortestTurn, type Spot, type Walker } from '@/entities/walker/model/walk';
import { heightAt } from '@/widgets/village/model/village-ground';
import { CAMP_LOGS, VILLAGE_BENCHES } from '@/widgets/village/model/village-map';
import { VILLAGE_PACE } from '@/widgets/village/model/village-walk';

export type BenchAction = { label: 'sit' | 'stand'; act: () => void };

// 앉는 동작에서 골반이 뒤로 움직이는 거리입니다.
const HIP_TRAVEL = 0.235;
const TURN_SECONDS = 0.24;
// 등받이가 있는 벤치는 앞쪽에, 윗면이 좁은 통나무는 가지를 피해 중앙에 앉습니다.
const seats = [
  ...VILLAGE_BENCHES.map(bench => ({ ...bench, front: 0.15, reach: 0.32 })),
  ...CAMP_LOGS.map(log => ({ ...log, front: 0.05, reach: 0.18 })),
].map(({ turn, ...seat }) => {
  const heading = (turn * Math.PI) / 180;
  return { ...seat, heading, sin: Math.sin(heading), cos: Math.cos(heading) };
});

/** 등받이 뒤나 공중에서는 앉지 않습니다. 원탁이 놓인 쪽도 탁자 양옆으로 돌아 들어오면 닿습니다. */
const nearby = (walker: Walker) => {
  if (!walker.isGrounded) return;
  return seats.find(({ x, z, sin, cos }) => {
    const dx = walker.x - x,
      dz = walker.z - z;
    return dx * dx + dz * dz < 1.38 ** 2 && dx * sin + dz * cos > 0.38;
  });
};

type Visit = {
  origin: Spot;
  target: Spot & { heading: number };
  phase: 'arrive' | 'turn' | 'down' | 'rest' | 'up' | 'leave';
  elapsed: number;
  released: boolean;
};

/** 평소 충돌 영역 안까지 직접 걸어 들어갑니다. 일어날 때에는 진입했던 빈 자리까지 같은 길로 나옵니다. */
export const createBenchVisit = (walker: Walker) => {
  let visit: Visit | undefined;
  let pose: BenchPose | undefined;

  /** 버튼을 누르기 전에 벤치를 벗어났으면 동작을 시작하지 않습니다. */
  const sit: BenchAction = {
    label: 'sit',
    act: () => {
      const bench = nearby(walker);
      if (visit || !bench) return;
      const { x, z, heading, sin, cos, front, reach } = bench;
      const offset = HIP_TRAVEL + front;
      const side = Math.max(-reach, Math.min(reach, (walker.x - x) * cos - (walker.z - z) * sin));
      visit = {
        origin: { x: walker.x, z: walker.z },
        target: { x: x + offset * sin + side * cos, z: z + offset * cos - side * sin, heading },
        phase: 'arrive',
        elapsed: 0,
        released: false,
      };
      walker.jumpWait = 0;
    },
  };
  /** E, 터치, 이동 재개가 한 번만 같은 기립 동작을 시작합니다. */
  const stand: BenchAction = {
    label: 'stand',
    act: () => {
      if (visit?.phase !== 'rest') return;
      visit.phase = 'up';
      visit.elapsed = 0;
    },
  };

  /** 화면을 떠날 때도 벤치 안이 재진입 위치가 되지 않게 합니다. */
  const reset = () => {
    if (!visit) return;
    Object.assign(walker, visit.origin);
    walker.y = heightAt(walker.x, walker.z);
    walker.velocity.x = walker.velocity.z = 0;
    visit = undefined;
    pose = undefined;
  };

  /** 실제로 전진한 거리만큼 발을 내딛고, 도착하면 관성을 남기지 않습니다. */
  const walkTo = (to: Spot, dt: number, reduced: boolean) => {
    const dx = to.x - walker.x,
      dz = to.z - walker.z;
    const distance = Math.hypot(dx, dz);
    const { speed, stride } = VILLAGE_PACE.walk;
    const done = reduced || distance <= speed * dt;
    const fraction = done ? 1 : (speed * dt) / distance;
    walker.x += dx * fraction;
    walker.z += dz * fraction;
    walker.y = heightAt(walker.x, walker.z);
    walker.velocity.x = done ? 0 : (dx * speed) / distance;
    walker.velocity.z = done ? 0 : (dz * speed) / distance;
    if (!reduced) walker.gait += ((distance * fraction) / stride) * 2 * Math.PI;
    walker.heading += shortestTurn(walker.heading, Math.atan2(dx, dz)) * Math.min(1, dt * 14);
    return done;
  };

  /** 착석 직전의 이동 입력을 무시하고, 키나 스틱을 놓은 뒤 새로 움직일 때만 일어납니다. */
  const step = (move: Spot, jump: boolean, delta: number, reduced: boolean) => {
    if (!visit) return false;
    const state = visit;
    const dt = Math.min(0.05, delta);
    walker.landed += dt;
    state.elapsed += dt;
    if (!move.x && !move.z) state.released = true;
    if (state.phase === 'arrive') {
      if (!walkTo(state.target, dt, reduced)) return true;
      state.phase = 'turn';
      state.elapsed = 0;
    }
    if (state.phase === 'turn') {
      const remaining = TURN_SECONDS - state.elapsed;
      if (!reduced && remaining > 0) {
        walker.heading +=
          shortestTurn(walker.heading, state.target.heading) * Math.min(1, dt / remaining);
        return true;
      }
      walker.heading = state.target.heading;
      state.phase = 'down';
      state.elapsed = 0;
    }
    if (state.phase === 'down' && (reduced || state.elapsed >= BENCH_DOWN_SECONDS)) {
      state.phase = 'rest';
      state.elapsed = 0;
    }
    if (
      state.phase === 'rest' &&
      state.elapsed >= 0.15 &&
      (jump || (state.released && (move.x || move.z)))
    )
      stand.act();
    if (state.phase === 'up' && (reduced || state.elapsed >= BENCH_UP_SECONDS)) {
      state.phase = 'leave';
      pose = undefined;
    }
    if (state.phase === 'leave') {
      if (walkTo(state.origin, dt, reduced)) reset();
    } else {
      pose = {
        clip:
          state.phase === 'down' ? 'bench_down' : state.phase === 'up' ? 'bench_up' : 'bench_sit',
        time: state.phase === 'rest' ? 0 : state.elapsed,
      };
    }
    return true;
  };
  return {
    step,
    reset,
    /** 가만히 앉으면 정지 화면으로 돌아가고, 앉고 일어나는 중에는 입력이 없어도 다음 동작을 그립니다. */
    get transitioning() {
      return !!visit && (visit.phase !== 'rest' || visit.elapsed < 0.15);
    },
    get pose() {
      return pose;
    },
    action: () => (visit ? (visit.phase === 'rest' ? stand : null) : nearby(walker) ? sit : null),
  };
};
