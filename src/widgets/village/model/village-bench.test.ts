// @vitest-environment node
import { expect, it } from 'vitest';

import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { createBenchVisit } from '@/widgets/village/model/village-bench';
import { CAMP_LOGS, CAMPFIRE, VILLAGE_BENCHES } from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS, createVillageWalker } from '@/widgets/village/model/village-walk';

const near = { x: 3.32, z: 9, heading: Math.PI / 2 };
const moving = { x: 1, z: 0 };
const still = { x: 0, z: 0 };

it('벤치 앞 지면에서만 앉기가 보이고 행동을 선택할 때도 같은 범위를 확인한다', () => {
  const walker = createVillageWalker(near);
  const bench = createBenchVisit(walker);
  const prompt = bench.action();
  expect(prompt?.label).toBe('sit');
  walker.isGrounded = false;
  expect(bench.action()).toBeNull();
  prompt?.act();
  expect(bench.step(moving, false, 1 / 60, false)).toBe(false);
  walker.isGrounded = true;
  walker.x = 5.5;
  walker.z = 9.8;
  expect(bench.action()).toBeNull();
});

it('걷던 키를 계속 누르면 착석을 유지하고 놓았다 다시 누르면 일어나 안전한 지면으로 돌아온다', () => {
  const walker = createVillageWalker(near);
  const bench = createBenchVisit(walker);
  bench.action()!.act();
  const clips = new Set<string>();
  for (let i = 0; i < 180; i++) {
    expect(bench.step(moving, false, 1 / 60, false)).toBe(true);
    if (bench.pose) clips.add(bench.pose.clip);
  }
  expect(clips).toEqual(new Set(['bench_down', 'bench_sit']));
  expect(bench.action()?.label).toBe('stand');
  expect(walker.heading).toBeCloseTo((VILLAGE_BENCHES[1].turn * Math.PI) / 180);
  expect(walker.velocity).toEqual({ x: 0, y: 0, z: 0 });
  bench.step(still, false, 1 / 60, false);
  bench.step(moving, false, 1 / 60, false);
  expect(bench.pose?.clip).toBe('bench_up');
  for (let i = 0; i < 160; i++) bench.step(moving, false, 1 / 60, false);
  expect(bench.pose).toBeUndefined();
  expect(bench.step(moving, false, 1 / 60, false)).toBe(false);
  expect(walker.x).toBeCloseTo(near.x);
  expect(walker.z).toBeCloseTo(near.z);
});

it('왼쪽 원탁 옆에서도 움직임 줄이기 설정으로 앉고 일어나며, 장면을 떠나면 원래 위치를 복원한다', () => {
  const walker = createVillageWalker({ ...near, x: -3.38, z: 9.7 });
  const bench = createBenchVisit(walker);
  bench.action()!.act();
  bench.step(still, false, 1 / 60, true);
  expect(bench.pose?.clip).toBe('bench_sit');
  bench.action()!.act();
  bench.step(still, false, 1 / 60, true);
  expect(bench.pose).toBeUndefined();
  bench.action()!.act();
  bench.step(still, false, 1 / 60, true);
  bench.reset();
  expect(walker.x).toBeCloseTo(-3.38);
  expect(walker.z).toBeCloseTo(9.7);
});

it('착지하자마자 앉아도 착지 효과가 반복되지 않고 첫 150ms의 이동과 점프는 흘려보낸다', () => {
  const walker = createVillageWalker(near);
  walker.landed = 0;
  const bench = createBenchVisit(walker);
  bench.action()!.act();
  bench.step(still, false, 1 / 60, true);
  expect(walker.landed).toBeGreaterThan(0);
  bench.step(moving, true, 0.05, true);
  bench.step(moving, true, 0.05, true);
  expect(bench.pose?.clip).toBe('bench_sit');
  bench.step(still, false, 0.05, true);
  bench.step(still, true, 0.05, true);
  expect(bench.pose).toBeUndefined();
});

it('가만히 서서 앉거나 일어날 때도 동작이 끝날 때까지 시야 갱신을 요청하고, 앉아 쉬면 멈춘다', () => {
  const bench = createBenchVisit(createVillageWalker(near));
  for (const label of ['sit', 'stand']) {
    expect(bench.action()?.label).toBe(label);
    bench.action()!.act();
    expect(bench.transitioning).toBe(true);
    for (let i = 0; i < 180 && bench.transitioning; i++) bench.step(still, false, 1 / 60, false);
    expect(bench.transitioning).toBe(false);
  }
  expect(bench.action()?.label).toBe('sit');
});

for (const [index, log] of CAMP_LOGS.entries()) {
  const heading = Math.atan2(CAMPFIRE.x - log.x, CAMPFIRE.z - log.z);
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const distance = Math.hypot(log.x - CAMPFIRE.x, log.z - CAMPFIRE.z);
  const middle = (CAMPFIRE.radius + distance - SEAT_HEIGHT / 2) / 2;
  const front = { x: CAMPFIRE.x - middle * sin, z: CAMPFIRE.z - middle * cos };

  it(`모닥불과 ${index + 1}번 통나무 사이에서는 양 끝까지 몸이 밀리지 않고 걸을 수 있어야 한다`, () => {
    // 통나무와 화덕 사이에는 한 사람이 지날 폭에 12cm까지만 여유를 둡니다.
    expect(distance - CAMPFIRE.radius - SEAT_HEIGHT / 2).toBeLessThanOrEqual(
      BODY_RADIUS * 2 + 0.12,
    );
    for (let i = -17; i <= 17; i++) {
      const side = i * 0.05;
      const spot = { x: front.x + side * cos, z: front.z - side * sin };
      expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
    }
  });

  it(`${index + 1}번 통나무 앞에서 앉으면 불을 바라보고 일어나면 걷던 자리로 돌아와야 한다`, () => {
    const walker = createVillageWalker({ ...front, heading: heading + Math.PI });
    const bench = createBenchVisit(walker);
    expect(bench.action()?.label).toBe('sit');
    bench.action()!.act();
    bench.step(still, false, 1 / 60, true);
    expect(bench.pose?.clip).toBe('bench_sit');
    expect(Math.cos(walker.heading - heading)).toBeCloseTo(1, 3);
    // 두 자리 모두 화면 앞쪽(+z)에서도 얼굴이 보이게 합니다.
    expect(Math.cos(walker.heading)).toBeGreaterThan(0.2);
    expect(bench.action()?.label).toBe('stand');
    bench.action()!.act();
    bench.step(still, false, 1 / 60, true);
    expect(bench.pose).toBeUndefined();
    expect(walker.x).toBeCloseTo(front.x);
    expect(walker.z).toBeCloseTo(front.z);
  });
}
