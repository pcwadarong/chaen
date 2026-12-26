/* @vitest-environment node */

import {
  floorAt,
  fromBridge,
  toBridge,
  VILLAGE_BRIDGES,
} from '@/widgets/village/model/village-bridges';
import { VILLAGE_PLACES } from '@/widgets/village/model/village-map';
import {
  BODY_RADIUS,
  createWalker,
  RUN_SPEED,
  speedOf,
  stepWalker,
  WALK_SPEED,
  type Walker,
  type WalkInput,
} from '@/widgets/village/model/village-walk';

const FRAME = 1 / 60;
const STILL: WalkInput = { isRunning: false, jump: false, move: { x: 0, z: 0 } };
const NORTH: WalkInput = { ...STILL, move: { x: 0, z: -1 } };

/** 같은 조작으로 여러 프레임을 걷습니다. */
const walk = (walker: Walker, input: WalkInput, seconds: number) => {
  for (let frame = 0; frame < seconds / FRAME; frame += 1) stepWalker(walker, input, FRAME);
};

describe('stepWalker', () => {
  it('방향을 밀고 있으면, 걷는 빠르기로 그쪽을 보며 나아가야 한다', () => {
    const walker = createWalker();
    const from = walker.z;
    walk(walker, { ...STILL, move: { x: 1, z: 0 } }, 0.7);

    expect(speedOf(walker)).toBeCloseTo(WALK_SPEED, 1);
    expect(walker.x).toBeGreaterThan(1.5);
    expect(walker.z).toBeCloseTo(from);
    expect(Math.sin(walker.heading)).toBeCloseTo(1, 1);
  });

  it('뛰면, 뛰는 빠르기가 되고 놓으면 멈춰야 한다', () => {
    const walker = createWalker();
    walk(walker, { ...NORTH, isRunning: true }, 1);
    expect(speedOf(walker)).toBeCloseTo(RUN_SPEED, 1);

    walk(walker, STILL, 1);
    expect(speedOf(walker)).toBeLessThan(0.05);
  });

  it('다리를 건너 언덕을 오르면, 발이 늘 바닥에 닿아 있어야 한다', () => {
    const walker = createWalker();
    for (let second = 0; second < 6; second += 1) {
      walk(walker, NORTH, 1);
      expect(walker.y).toBe(floorAt(walker.x, walker.z));
    }
    expect(walker.y).toBeGreaterThan(1);
  });

  it('벽에 막히면, 뚫지 않고 걸음도 멈춰야 한다', () => {
    const [{ size, z }] = VILLAGE_PLACES;
    const walker = createWalker();
    walk(walker, { ...NORTH, isRunning: true }, 12);
    const { gait } = walker;
    walk(walker, NORTH, 0.5);

    expect(walker.z).toBeGreaterThan(z + size.halfZ);
    expect(speedOf(walker)).toBeLessThan(0.05);
    expect(walker.gait - gait).toBeLessThan(0.1);
  });

  it('점프하면, 떠올랐다가 땅으로 돌아와야 한다', () => {
    const walker = createWalker();
    stepWalker(walker, { ...STILL, jump: true }, FRAME);
    walk(walker, STILL, 0.3);
    expect(walker.isGrounded).toBe(false);
    expect(walker.y).toBeGreaterThan(floorAt(walker.x, walker.z) + 0.5);

    walk(walker, STILL, 1);
    expect(walker.isGrounded).toBe(true);
    expect(walker.y).toBe(floorAt(walker.x, walker.z));
  });

  it('뛰어오르는 중에 오르막이 먼저 닿으면, 땅에 묻히지 않아야 한다', () => {
    const run = { ...NORTH, isRunning: true };
    // 다리 앞부터 갤러리 언덕까지, 조금씩 다른 자리에서 뛰어 봅니다.
    for (let z = 2; z > -11; z -= 0.5) {
      const walker = { ...createWalker(), x: -1, y: floorAt(-1, z), z };
      walk(walker, run, 0.1);
      stepWalker(walker, { ...run, jump: true }, FRAME);
      for (let frame = 0; frame < 50; frame += 1) {
        stepWalker(walker, run, FRAME);
        expect(walker.y).toBeGreaterThanOrEqual(floorAt(walker.x, walker.z));
      }
    }
  });

  it('공중에서 점프를 눌러도, 두 번 뛰지 않아야 한다', () => {
    const walker = createWalker();
    stepWalker(walker, { ...STILL, jump: true }, FRAME);
    walk(walker, STILL, 0.2);
    const { y: speed } = walker.velocity;
    stepWalker(walker, { ...STILL, jump: true }, FRAME);

    expect(walker.velocity.y).toBeLessThan(speed);
  });

  it('탭을 떠났다 돌아와 한참 지났어도, 한 번에 멀리 건너뛰지 않아야 한다', () => {
    const walker = createWalker();
    const { z } = walker;
    stepWalker(walker, { ...NORTH, isRunning: true }, 30);

    expect(z - walker.z).toBeLessThan(0.5);
  });

  it.each(VILLAGE_BRIDGES)(
    '화면이 느릴 때 난간으로 뛰어도, 다리 밖으로 넘어가지 않아야 한다',
    bridge => {
      const center = fromBridge(bridge, { along: 0, side: 0 });
      const beside = fromBridge(bridge, { along: 0, side: 1 });
      const move = { x: beside.x - center.x, z: beside.z - center.z };
      // 한 걸음이 난간에 걸리는 자리가 저마다 달라, 조금씩 옮겨 가며 달립니다.
      for (let side = 0; side < bridge.halfWidth - BODY_RADIUS; side += 0.05) {
        const spot = fromBridge(bridge, { along: 0, side });
        const velocity = { x: move.x * RUN_SPEED, y: 0, z: move.z * RUN_SPEED };
        const walker = { ...createWalker(), ...spot, velocity, y: floorAt(spot.x, spot.z) };
        stepWalker(walker, { isRunning: true, jump: false, move }, 0.05);

        expect(Math.abs(toBridge(bridge, walker).side)).toBeLessThan(bridge.halfWidth);
      }
    },
  );

  it('처음부터 자세를 계산할 수 있게, 모든 값이 유한해야 한다', () => {
    const { velocity, ...walker } = createWalker();

    Object.values({ ...velocity, ...walker })
      .filter(value => typeof value === 'number')
      .forEach(value => expect(Number.isFinite(value)).toBe(true));
  });
});
