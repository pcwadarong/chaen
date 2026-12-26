/* @vitest-environment node */

import {
  heightAt,
  isCovered,
  pushOut,
  VILLAGE_BOUNDS,
  VILLAGE_LAMPS,
  VILLAGE_PATHS,
  VILLAGE_PLACES,
  VILLAGE_SPAWN,
} from '@/widgets/village/model/village-map';

const BODY = 0.32;

describe('heightAt', () => {
  it('입구에서 갤러리로 갈수록, 땅이 높아져야 한다', () => {
    const [entrance, middle, gallery] = [20, 1, -16].map(z => heightAt(0, z));

    expect(entrance).toBeLessThan(middle);
    expect(middle).toBeLessThan(gallery);
  });

  it('건물이 선 자리는, 벽이 뜨거나 묻히지 않게 평평해야 한다', () => {
    VILLAGE_PLACES.forEach(({ size, x, z }) => {
      const corners = [-1, 1].flatMap(sideX =>
        [-1, 1].map(sideZ => heightAt(x + sideX * size.halfX, z + sideZ * size.halfZ)),
      );

      expect(Math.max(...corners) - Math.min(...corners)).toBeLessThan(0.05);
    });
  });

  it('땅의 끝을 벗어나도, 숫자를 돌려줘야 한다', () => {
    expect(heightAt(500, -500)).toEqual(expect.any(Number));
    expect(heightAt(500, -500)).not.toBeNaN();
  });
});

describe('pushOut', () => {
  it('빈 땅이면, 가려던 자리에 그대로 서야 한다', () => {
    expect(pushOut(VILLAGE_SPAWN, BODY)).toEqual(VILLAGE_SPAWN);
  });

  it('건물의 앞벽으로 들어가면, 옆으로는 그대로 두고 벽 앞으로만 밀어내야 한다', () => {
    const [{ size, x, z }] = VILLAGE_PLACES;
    const spot = pushOut({ x: x + 1, z: z + size.halfZ - 0.1 }, BODY);

    expect(spot.x).toBe(x + 1);
    expect(spot.z).toBeCloseTo(z + size.halfZ + BODY);
  });

  it('등의 한가운데에 서더라도, 밖으로 나와야 한다', () => {
    const [lamp] = VILLAGE_LAMPS;
    const spot = pushOut(lamp, BODY);

    expect(Math.hypot(spot.x - lamp.x, spot.z - lamp.z)).toBeGreaterThanOrEqual(BODY);
  });

  it('마을 밖으로 나가면, 가장자리로 되돌려야 한다', () => {
    const spot = pushOut({ x: 200, z: 0 }, BODY);

    expect(Math.hypot(spot.x - VILLAGE_BOUNDS.x, spot.z - VILLAGE_BOUNDS.z)).toBeCloseTo(
      VILLAGE_BOUNDS.radius,
    );
  });

  it('길 위라면, 건물 앞까지 막히지 않아야 한다', () => {
    VILLAGE_PATHS.forEach(({ points }) =>
      points.slice(0, -2).forEach(([x, z], index) => {
        const [nextX, nextZ] = points[index + 1];
        [0, 0.25, 0.5].forEach(step => {
          const spot = { x: x + (nextX - x) * step, z: z + (nextZ - z) * step };
          // 처음 서는 자리보다 남쪽은 마을 끝까지 이어지는 길입니다.
          if (spot.z > VILLAGE_SPAWN.z) return;

          expect(pushOut(spot, BODY)).toEqual(spot);
        });
      }),
    );
  });
});

describe('isCovered', () => {
  it('땅속과 건물 속이면 가린 것이고, 그 위의 하늘이면 트인 것이어야 한다', () => {
    const [{ height, x, z }] = VILLAGE_PLACES;
    const ground = heightAt(x, z);

    expect(isCovered(VILLAGE_SPAWN.x, -1, VILLAGE_SPAWN.z, 0.2)).toBe(true);
    expect(isCovered(x, ground + 2, z, 0.2)).toBe(true);
    expect(isCovered(x, ground + height + 1, z, 0.2)).toBe(false);
  });
});
