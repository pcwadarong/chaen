/* @vitest-environment node */

import { createAvatarMotion } from '@/entities/character/lib/avatar-motion';
import {
  createVillageWalker,
  stepInVillage,
  VILLAGE_PACE,
} from '@/widgets/village/model/village-walk';

const FRAME = 1 / 60;

describe('createAvatarMotion', () => {
  it('정지 중에는 숨쉬기를 이어가고, 움직임 줄이기가 켜지면 숨쉬기와 착지 반동이 없어야 한다', () => {
    const pose = createAvatarMotion(VILLAGE_PACE);
    const walker = createVillageWalker();
    const start = pose(walker, FRAME, false);
    expect(pose(walker, FRAME, false).time).toBeGreaterThan(start.time);
    walker.landed = 0.1;
    expect(pose(walker, FRAME, true)).toEqual({ clip: 'idle', time: 0 });
  });

  it('평지에서 걷기 키를 계속 눌러도 뛰지 않고 분당 175~182보로 걸어야 한다', () => {
    const walker = createVillageWalker();
    const pose = createAvatarMotion(VILLAGE_PACE);
    const east = { move: { x: 1, z: 0 }, isRunning: false, jump: false };
    for (let i = 0; i < 30; i++) stepInVillage(walker, east, FRAME);
    const start = walker.gait;
    for (let i = 0; i < 90; i++) {
      stepInVillage(walker, east, FRAME);
      expect(pose(walker, FRAME, false).clip).toBe('walk');
    }
    const cadence = ((walker.gait - start) / Math.PI) * (60 / (90 * FRAME));
    expect(cadence).toBeGreaterThanOrEqual(175);
    expect(cadence).toBeLessThanOrEqual(182);
  });

  it('걷기에서 달리기로 넘어가도 발소리 시점에 같은 발이 땅에 닿아야 한다', () => {
    const pose = createAvatarMotion(VILLAGE_PACE);
    const walker = createVillageWalker();
    walker.velocity.z = VILLAGE_PACE.walk.speed;
    walker.gait = Math.PI / 2;
    expect(pose(walker, FRAME, false)).toEqual({ clip: 'walk', time: 0 });
    walker.gait += Math.PI;
    expect(pose(walker, FRAME, false)).toEqual({ clip: 'walk', time: 0.5 });
    walker.velocity.z = VILLAGE_PACE.run.speed;
    const running = pose(walker, FRAME, true);
    expect(running.clip).toBe('run');
    expect(running.time).toBeCloseTo(1 / 3);
    walker.gait += Math.PI;
    expect(pose(walker, FRAME, true).time).toBeCloseTo(0);
  });

  it('스틱이 출발이나 달리기 경계에서 조금 흔들려도 방금 시작한 동작이 끊기지 않아야 한다', () => {
    const pose = createAvatarMotion(VILLAGE_PACE);
    const walker = createVillageWalker();
    const at = (speed: number) => {
      walker.velocity.z = speed;
      return pose(walker, FRAME, false).clip;
    };
    expect(at(0.18)).toBe('idle');
    expect(at(0.25)).toBe('walk');
    expect(at(0.18)).toBe('walk');
    expect(at(0.08)).toBe('idle');
    expect(at(1.8)).toBe('jog');
    expect(at(5.2)).toBe('jog');
    expect(at(5.4)).toBe('run');
    expect(at(5.2)).toBe('run');
    expect(at(VILLAGE_PACE.walk.speed)).toBe('walk');
  });

  it('점프 중에는 공중 구간만 재생하고, 제자리 착지 뒤에는 무릎을 펴고 대기해야 한다', () => {
    const pose = createAvatarMotion(VILLAGE_PACE);
    const walker = createVillageWalker();
    const input = { isRunning: false, jump: false, move: { x: 0, z: 0 } };
    stepInVillage(walker, { ...input, jump: true }, FRAME);
    let previous = 8 / 24;
    for (let i = 0; i < 60 && !walker.isGrounded; i++) {
      const jump = pose(walker, FRAME, false);
      expect(jump.clip).toBe('jump');
      expect(jump.time).toBeGreaterThanOrEqual(previous);
      expect(jump.time).toBeLessThan(18 / 24);
      previous = jump.time;
      stepInVillage(walker, input, FRAME);
    }
    expect(previous).toBeGreaterThan(17 / 24);
    expect(pose(walker, FRAME, false)).toEqual({ clip: 'land', time: 0 });
    walker.landed = 1;
    expect(pose(walker, FRAME, false).clip).toBe('idle');
  });

  it('달리다 뛰면 공중 자세가 우선이고, 착지하자마자 발이 다시 움직여야 한다', () => {
    const pose = createAvatarMotion(VILLAGE_PACE);
    const walker = createVillageWalker();
    walker.velocity.x = VILLAGE_PACE.run.speed;
    walker.isGrounded = false;
    walker.velocity.y = -12;
    const fall = pose(walker, FRAME, false);
    expect(fall.clip).toBe('jump');
    expect(fall.time).toBeLessThan(18 / 24);
    walker.isGrounded = true;
    walker.landed = 0;
    expect(pose(walker, FRAME, false).clip).toBe('run');
  });
});
