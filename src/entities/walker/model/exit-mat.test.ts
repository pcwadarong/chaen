import { isSteppingOut } from '@/entities/walker/model/exit-mat';

const mat = { halfX: 0.6, halfZ: 0.3, x: 1, z: 3 };

describe('isSteppingOut', () => {
  it('천을 밟고 앞으로 걸으면, 나가야 한다', () => {
    expect(isSteppingOut(mat, { heading: 0, x: 1, z: 3 }, true)).toBe(true);
    expect(isSteppingOut(mat, { heading: Math.PI / 4, x: 1.5, z: 3.1 }, true)).toBe(true);
  });

  it('천 위에 서 있기만 하거나 옆이나 안쪽으로 걸으면, 나가지 않아야 한다', () => {
    expect(isSteppingOut(mat, { heading: 0, x: 1, z: 3 }, false)).toBe(false);
    expect(isSteppingOut(mat, { heading: Math.PI / 2, x: 1, z: 3 }, true)).toBe(false);
    expect(isSteppingOut(mat, { heading: Math.PI, x: 1, z: 3 }, true)).toBe(false);
  });

  it('천에 닿지 않았거나 천 옆이라면, 나가지 않아야 한다', () => {
    expect(isSteppingOut(mat, { heading: 0, x: 1, z: 2.9 }, true)).toBe(false);
    expect(isSteppingOut(mat, { heading: 0, x: 1.7, z: 3 }, true)).toBe(false);
  });
});
