/* @vitest-environment node */

import { speedOf, type Walker, type WalkInput } from '@/entities/walker/model/walk';
import { findArrivalSpot } from '@/widgets/village/model/village-arrival';
import { fromBridge, toBridge, VILLAGE_BRIDGES } from '@/widgets/village/model/village-bridges';
import { floorAt } from '@/widgets/village/model/village-floor';
import { createRabbitJourney } from '@/widgets/village/model/village-guide';
import { LEDGE_STAIRS, VILLAGE_LEDGES, VILLAGE_PLACES } from '@/widgets/village/model/village-map';
import { RIVER_LINE, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { VILLAGE_SOLIDS } from '@/widgets/village/model/village-solids';
import {
  BODY_RADIUS,
  createVillageWalker,
  stepInVillage,
  VILLAGE_PACE,
} from '@/widgets/village/model/village-walk';

const FRAME = 1 / 60;
const STILL: WalkInput = { isRunning: false, jump: false, move: { x: 0, z: 0 } };
const NORTH: WalkInput = { ...STILL, move: { x: 0, z: -1 } };
/** 계단 앞에서 출발해 반대편에 닿을 때까지 가속과 방향 전환을 감안한 시간입니다. */
const STAIR_SECONDS = (LEDGE_STAIRS.run + 0.6) / VILLAGE_PACE.walk.speed;

/** 같은 조작으로 여러 프레임을 걷습니다. */
const walk = (walker: Walker, input: WalkInput, seconds: number) => {
  for (let frame = 0; frame < seconds / FRAME; frame += 1) stepInVillage(walker, input, FRAME);
};

describe('stepInVillage', () => {
  it('안내판에서 기다리는 토끼 앞에서는 달려도 멈추고 토끼가 떠나면 그 자리를 지나야 한다', () => {
    const rabbit = createRabbitJourney()(0, false, true)!;
    const walker = createVillageWalker({ x: rabbit.x, z: rabbit.z + 1.4, heading: Math.PI });
    for (let i = 0; i < 30; i++) {
      stepInVillage(walker, { ...NORTH, isRunning: true }, 0.05, rabbit.waiting);
      expect(walker.z - rabbit.z).toBeGreaterThanOrEqual(BODY_RADIUS + 0.25);
    }
    expect(speedOf(walker)).toBeCloseTo(0);
    walk(walker, NORTH, 1);
    expect(walker.z).toBeLessThan(rabbit.z);
  });

  it('캐릭터가 먼저 대기 자리에 서 있으면 뒤늦게 온 토끼가 캐릭터를 밀어내지 않아야 한다', () => {
    const rabbit = createRabbitJourney()(0, false, true)!;
    const walker = createVillageWalker({ ...rabbit, heading: 0 });
    stepInVillage(walker, STILL, FRAME, rabbit.waiting);
    expect(speedOf(walker)).toBe(0);
    expect(walker.z).toBe(rabbit.z);
  });

  it('어귀에서 뒤로 걸어도 시작선을 넘지 않고 마을 안쪽으로는 걸어갈 수 있어야 한다', () => {
    const walker = createVillageWalker();
    const { z } = walker;
    walk(walker, { ...STILL, move: { x: 0, z: 1 } }, 1);
    expect(walker.z).toBeCloseTo(z);
    walk(walker, NORTH, 1);
    expect(walker.z).toBeLessThan(z - 1);
  });

  it('방향키만 계속 누르면 같은 방향으로 걷는 속도와 보폭을 유지해야 한다', () => {
    const walker = createVillageWalker(findArrivalSpot('plaza'));
    const from = walker.z;
    const east = { ...STILL, move: { x: 1, z: 0 } };
    walk(walker, east, 0.4);

    expect(speedOf(walker)).toBeCloseTo(VILLAGE_PACE.walk.speed, 1);
    const { gait, x } = walker;
    walk(walker, east, 2);
    expect(speedOf(walker)).toBeCloseTo(VILLAGE_PACE.walk.speed, 1);
    expect(walker.x - x).toBeCloseTo(VILLAGE_PACE.walk.speed * 2, 2);
    expect(walker.gait - gait).toBeCloseTo(
      ((walker.x - x) / VILLAGE_PACE.walk.stride) * 2 * Math.PI,
    );
    expect(walker.z).toBeCloseTo(from);
    expect(Math.sin(walker.heading)).toBeCloseTo(1, 1);
  });

  it('방향키를 누른 채 Shift만 놓으면 달리기에서 걷기로 돌아와야 한다', () => {
    const walker = createVillageWalker();
    walk(walker, { ...NORTH, isRunning: true }, 0.6);
    expect(speedOf(walker)).toBeCloseTo(VILLAGE_PACE.run.speed, 1);
    walk(walker, NORTH, 1);
    expect(speedOf(walker)).toBeCloseTo(VILLAGE_PACE.walk.speed, 1);
    expect(walker.velocity.z).toBeLessThan(0);
  });

  it.each([
    { label: '왼쪽', side: -1 },
    { label: '오른쪽', side: 1 },
  ])('광장 $label 벤치를 따라 걸을 때 발이 옆 화분 안으로 밀려들지 않아야 한다', ({ side }) => {
    const walker = createVillageWalker({ heading: 0, x: side * 5.355, z: 8.89 });
    const move = { x: -side, z: 0 };
    for (let frame = 0; frame < 10; frame += 1) {
      stepInVillage(walker, { ...STILL, move }, FRAME);
      for (const solid of VILLAGE_SOLIDS) {
        if (solid.kind !== 'circle') continue;
        const distance = Math.hypot(walker.x - solid.x, walker.z - solid.z);
        expect(distance).toBeGreaterThanOrEqual(solid.radius + BODY_RADIUS - 1e-6);
      }
    }
  });

  it('뛰면, 뛰는 빠르기가 되고 놓으면 멈춰야 한다', () => {
    const walker = createVillageWalker();
    walk(walker, { ...NORTH, isRunning: true }, 1);
    expect(speedOf(walker)).toBeCloseTo(VILLAGE_PACE.run.speed, 1);

    walk(walker, STILL, 1);
    expect(speedOf(walker)).toBeLessThan(0.05);
  });

  it('다리를 건너 언덕을 오르면, 발이 늘 바닥에 닿아 있어야 한다', () => {
    const walker = createVillageWalker(findArrivalSpot('plaza'));
    const seconds = (walker.z - VILLAGE_LEDGES[0].front) / VILLAGE_PACE.walk.speed;
    for (let second = 0; second < seconds; second += 1) {
      walk(walker, NORTH, 1);
      expect(walker.y).toBe(floorAt(walker.x, walker.z));
    }
    expect(walker.y).toBeGreaterThan(0.8);
  });

  it.each([2.5, 3.52])(
    '갤러리 계단 중심에서 옆으로 %sm 떨어지면 위쪽 단만 점프 없이 오를 수 있어야 한다',
    offset => {
      const [lower, upper] = VILLAGE_LEDGES;
      const x = LEDGE_STAIRS.x + offset;
      for (const ledge of [lower, upper]) {
        const z = ledge.front + LEDGE_STAIRS.run + 0.3;
        const walker = createVillageWalker({ heading: Math.PI, x, z });
        walk(walker, NORTH, STAIR_SECONDS);

        expect(walker.y).toBeCloseTo(ledge === upper ? ledge.top : ledge.base, 1);
      }
    },
  );

  it('벽에 막히면, 뚫지 않고 걸음도 멈춰야 한다', () => {
    const [{ size, z }] = VILLAGE_PLACES;
    const walker = createVillageWalker(findArrivalSpot('plaza'));
    walk(walker, { ...NORTH, isRunning: true }, 12);
    const { gait } = walker;
    walk(walker, NORTH, 0.5);

    expect(walker.z).toBeCloseTo(z + size.halfZ + BODY_RADIUS);
    expect(speedOf(walker)).toBeLessThan(0.05);
    expect(walker.gait - gait).toBeLessThan(0.1);
  });

  it('점프하면, 떠올랐다가 땅으로 돌아와야 한다', () => {
    const walker = createVillageWalker();
    stepInVillage(walker, { ...STILL, jump: true }, FRAME);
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
      const walker = { ...createVillageWalker(), x: -1, y: floorAt(-1, z), z };
      walk(walker, run, 0.1);
      stepInVillage(walker, { ...run, jump: true }, FRAME);
      for (let frame = 0; frame < 50; frame += 1) {
        stepInVillage(walker, run, FRAME);
        expect(walker.y).toBeGreaterThanOrEqual(floorAt(walker.x, walker.z));
      }
    }
  });

  it('공중에서 점프를 눌러도, 두 번 뛰지 않아야 한다', () => {
    const walker = createVillageWalker();
    stepInVillage(walker, { ...STILL, jump: true }, FRAME);
    walk(walker, STILL, 0.2);
    const { y: speed } = walker.velocity;
    stepInVillage(walker, { ...STILL, jump: true }, FRAME);

    expect(walker.velocity.y).toBeLessThan(speed);
  });

  it('탭을 떠났다 돌아와 한참 지났어도, 한 번에 멀리 건너뛰지 않아야 한다', () => {
    const walker = createVillageWalker();
    const { z } = walker;
    stepInVillage(walker, { ...NORTH, isRunning: true }, 30);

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
        const velocity = {
          x: move.x * VILLAGE_PACE.run.speed,
          y: 0,
          z: move.z * VILLAGE_PACE.run.speed,
        };
        const walker = { ...createVillageWalker(), ...spot, velocity, y: floorAt(spot.x, spot.z) };
        stepInVillage(walker, { isRunning: true, jump: false, move }, 0.05);

        expect(Math.abs(toBridge(bridge, walker).side)).toBeLessThan(bridge.halfWidth);
      }
    },
  );

  it('처음부터 자세를 계산할 수 있게, 모든 값이 유한해야 한다', () => {
    const { velocity, ...walker } = createVillageWalker();

    Object.values({ ...velocity, ...walker })
      .filter(value => typeof value === 'number')
      .forEach(value => expect(Number.isFinite(value)).toBe(true));
  });
});

describe('물속 걷기', () => {
  /** 다리와 떨어진 강 한가운데에 선 사람입니다. */
  const createWader = () => {
    const spot = RIVER_LINE.find(({ x }) => x > -12) ?? RIVER_LINE[0];

    return { ...createVillageWalker(), x: spot.x, y: floorAt(spot.x, spot.z), z: spot.z };
  };

  it('물에 뛰어내리면, 발이 닿은 바로 그 프레임부터 잠겨 있어야 한다', () => {
    const { x, z } = RIVER_LINE[Math.floor(RIVER_LINE.length / 2)];
    const walker: Walker = { ...createVillageWalker(), isGrounded: false, x, y: 2, z };
    while (!walker.isGrounded) stepInVillage(walker, STILL, FRAME);

    expect(walker.landed).toBe(0);
    expect(walker.wade).toBeGreaterThan(0);
  });

  it('물에 들어가면, 무릎까지 잠겨 느려지고 건너편으로 나와야 한다', () => {
    const walker = createWader();
    walk(walker, NORTH, 0.4);
    expect(walker.wade).toBe(1);
    expect(speedOf(walker)).toBeLessThan(VILLAGE_PACE.walk.speed * 0.7);

    walk(walker, NORTH, (2 * VILLAGE_RIVER.halfWidth) / VILLAGE_PACE.walk.speed);
    expect(walker.wade).toBe(0);
    expect(speedOf(walker)).toBeCloseTo(VILLAGE_PACE.walk.speed, 1);
  });

  it.each(VILLAGE_BRIDGES)(
    '물속에서 다리로 걸으면, 위로 끌려 올라가지 않고 막혀야 한다',
    bridge => {
      [-1, 1].forEach(edge => {
        const spot = fromBridge(bridge, { along: 0, side: edge * 2 });
        const center = fromBridge(bridge, { along: 0, side: 0 });
        const walker = { ...createVillageWalker(), ...spot, y: floorAt(spot.x, spot.z) };
        const move = { x: (center.x - spot.x) / 2, z: (center.z - spot.z) / 2 };
        walk(walker, { ...STILL, move }, 1.5);

        expect(Math.abs(toBridge(bridge, walker).side)).toBeGreaterThan(bridge.halfWidth);
        expect(walker.y).toBeLessThan(floorAt(center.x, center.z) - 0.5);
      });
    },
  );
});

describe.each(VILLAGE_LEDGES)('단', ledge => {
  /** 계단에서 떨어진 단의 앞에 선 사람입니다. */
  const createAhead = () => {
    // 위쪽 단의 중앙에서 4m 떨어진 곳은 새 돌 난간 안입니다. 난간이 없는 끝쪽을 사용합니다.
    const spot = { x: ledge.x + ledge.halfX - 0.6, z: ledge.front + 0.8 };

    return { ...createVillageWalker(), ...spot, y: floorAt(spot.x, spot.z) };
  };

  it('걸어서는 못 오르고, 점프하면 올라서야 한다', () => {
    const walker = createAhead();
    walk(walker, NORTH, 1);
    expect(walker.z).toBeCloseTo(ledge.front + BODY_RADIUS);
    expect(walker.y).toBeCloseTo(ledge.base, 1);

    stepInVillage(walker, { ...NORTH, jump: true }, FRAME);
    walk(walker, NORTH, 0.6);
    expect(walker.isGrounded).toBe(true);
    expect(walker.y).toBeCloseTo(ledge.top, 1);
  });

  it('위에서 끝을 넘어 걸으면, 순간이동하지 않고 떨어져야 한다', () => {
    const walker = createAhead();
    walker.z = ledge.front - 0.5;
    walker.y = ledge.top;
    let { y } = walker;
    let hasFallen = false;
    for (let frame = 0; frame < 54; frame += 1) {
      stepInVillage(walker, { ...STILL, move: { x: 0, z: 1 } }, FRAME);
      hasFallen ||= !walker.isGrounded;
      expect(y - walker.y).toBeLessThan(0.15);
      ({ y } = walker);
    }

    expect(hasFallen).toBe(true);
    expect(walker.y).toBe(floorAt(walker.x, walker.z));
  });

  it('돌계단으로는, 뛰지 않고 오르내려야 한다', () => {
    const walker = createVillageWalker();
    Object.assign(walker, { x: LEDGE_STAIRS.x, z: ledge.front + LEDGE_STAIRS.run + 0.3 });
    walker.y = floorAt(walker.x, walker.z);
    [
      { goal: ledge.top, z: -1 },
      { goal: ledge.base, z: 1 },
    ].forEach(({ goal, z }) => {
      let steepest = 0;
      for (
        let frame = 0;
        frame < STAIR_SECONDS / FRAME && Math.abs(walker.y - goal) > 0.01;
        frame += 1
      ) {
        stepInVillage(walker, { ...STILL, move: { x: 0, z } }, FRAME);
        expect(walker.isGrounded).toBe(true);
        steepest = Math.max(steepest, -z * walker.incline);
      }
      expect(steepest).toBeGreaterThan(0.4);
      expect(walker.y).toBeCloseTo(goal, 1);
    });
  });
});
