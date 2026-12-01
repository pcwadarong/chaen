/* @vitest-environment node */

import { stepSpring } from '@/widgets/gallery-room/model/spring';

/**
 * 1을 목표로 정한 시간 동안 진행합니다.
 */
const run = (seconds: number, framesPerSecond: number) => {
  const spring = { value: 0, velocity: 0 };
  const path = [0];

  for (let frame = 0; frame < Math.round(seconds * framesPerSecond); frame += 1) {
    stepSpring(spring, 1, 6, 1 / framesPerSecond);
    path.push(spring.value);
  }

  return { path, spring };
};

describe('stepSpring', () => {
  it('화면 주사율이 달라도, 같은 시간 뒤에는 같은 자리에 있어야 한다', () => {
    expect(run(0.5, 30).spring.value).toBeCloseTo(run(0.5, 120).spring.value, 6);
  });

  it('멈춰 있다가 출발하면, 첫걸음보다 다음 걸음이 커서 부드럽게 빨라져야 한다', () => {
    const { path } = run(0.1, 120);

    expect(path[2] - path[1]).toBeGreaterThan(path[1] - path[0]);
  });

  it('목표에 도착할 때, 목표를 지나치지 않아야 한다', () => {
    const { path, spring } = run(3, 60);

    expect(Math.max(...path)).toBeLessThanOrEqual(1);
    expect(spring.value).toBeCloseTo(1, 4);
  });

  it('가는 도중 목표가 되돌아가면, 한 걸음에 방향을 꺾지 않고 속도를 줄인 뒤 돌아와야 한다', () => {
    const { spring } = run(0.15, 120);
    const before = spring.value;

    stepSpring(spring, 0, 6, 1 / 120);
    expect(spring.value).toBeGreaterThan(before);
  });
});
