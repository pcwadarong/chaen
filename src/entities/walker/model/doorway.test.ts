import { type Doorway, isSteppingOut, keepOnFloor } from '@/entities/walker/model/doorway';

const doorway: Doorway = { from: 3, halfX: 0.6, to: 4, x: 1 };
const RADIUS = 0.24;

describe('isSteppingOut', () => {
  it('문간에 들어서서 앞으로 걸으면, 나가야 한다', () => {
    expect(isSteppingOut(doorway, { heading: 0, x: 1, z: 3.4 }, true)).toBe(true);
    expect(isSteppingOut(doorway, { heading: Math.PI / 4, x: 1.5, z: 3.5 }, true)).toBe(true);
  });

  it('문간에 서 있기만 하거나 옆이나 안쪽으로 걸으면, 나가지 않아야 한다', () => {
    expect(isSteppingOut(doorway, { heading: 0, x: 1, z: 3.4 }, false)).toBe(false);
    expect(isSteppingOut(doorway, { heading: Math.PI / 2, x: 1, z: 3.4 }, true)).toBe(false);
    expect(isSteppingOut(doorway, { heading: Math.PI, x: 1, z: 3.4 }, true)).toBe(false);
  });

  it('문턱에 막 닿았거나 문간 옆이라면, 나가지 않아야 한다', () => {
    expect(isSteppingOut(doorway, { heading: 0, x: 1, z: 3.1 }, true)).toBe(false);
    expect(isSteppingOut(doorway, { heading: 0, x: 1.7, z: 3.4 }, true)).toBe(false);
  });
});

describe('keepOnFloor', () => {
  it('방 안이거나 문간 안이라면, 그 자리에 그대로 서야 한다', () => {
    expect(keepOnFloor(doorway, { x: -2, z: 2.7 }, RADIUS)).toEqual({ x: -2, z: 2.7 });
    expect(keepOnFloor(doorway, { x: 1.2, z: 3.5 }, RADIUS)).toEqual({ x: 1.2, z: 3.5 });
  });

  it('문간에서 먼 앞쪽 끝을 넘으려 하면, 방 안에서 멈춰야 한다', () => {
    const { x, z } = keepOnFloor(doorway, { x: -2, z: 3.2 }, RADIUS);

    expect(x).toBe(-2);
    expect(z).toBeCloseTo(3 - RADIUS);
  });

  it('문간 안에서 옆으로 벗어나려 하면, 문간의 옆면에서 멈춰야 한다', () => {
    const { x, z } = keepOnFloor(doorway, { x: 1.5, z: 3.5 }, RADIUS);

    expect(x).toBeCloseTo(1.6 - RADIUS);
    expect(z).toBe(3.5);
  });

  it('문간의 끝까지 걸어도, 바닥 밖으로 나가지 않아야 한다', () => {
    expect(keepOnFloor(doorway, { x: 1, z: 9 }, RADIUS).z).toBeLessThanOrEqual(4 - RADIUS);
  });
});
