/* @vitest-environment node */

import { STEP_UP } from '@/entities/walker/model/walk';
import {
  deckAt,
  fromBridge,
  toBridge,
  VILLAGE_BRIDGES,
} from '@/widgets/village/model/village-bridges';
import { floorAt, waterDepthAt } from '@/widgets/village/model/village-floor';
import { heightAt } from '@/widgets/village/model/village-ground';
import {
  LEDGE_DEPTH,
  LEDGE_STAIRS,
  PLAZA_FURNITURE,
  VILLAGE_BENCHES,
  VILLAGE_BOUNDS,
  VILLAGE_LAMPS,
  VILLAGE_LEDGES,
  VILLAGE_PATHS,
  VILLAGE_PLACES,
  VILLAGE_PLAZA,
  VILLAGE_SIGNPOST,
  VILLAGE_SPAWN,
  VILLAGE_TREES,
} from '@/widgets/village/model/village-map';
import {
  findRiver,
  RIVER_LINE,
  VILLAGE_RIVER,
  WATER_MESH_HALF_WIDTH,
} from '@/widgets/village/model/village-river';
import { besideRiver } from '@/widgets/village/model/village-rocks';
import { isCovered, isLabelBehindBuilding, pushOut } from '@/widgets/village/model/village-solids';

const BODY = 0.32;
const isInside = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z) < VILLAGE_BOUNDS.radius;

describe('배치', () => {
  it('갤러리 위 계단에서 양옆 난간은 통과할 수 없고 가운데 카펫은 걸어갈 수 있어야 한다', () => {
    const { front, stairHalfWidth, top } = VILLAGE_LEDGES.find(ledge => ledge.landing)!;
    const z = front + LEDGE_STAIRS.run / 2;
    for (const side of [-1, 1]) {
      const x = LEDGE_STAIRS.x + side * (stairHalfWidth - 0.1);
      expect(Math.abs(pushOut({ x, z }, BODY, top).x - LEDGE_STAIRS.x)).toBeLessThanOrEqual(
        stairHalfWidth - BODY,
      );
    }
    const path = { x: LEDGE_STAIRS.x, z };
    expect(pushOut(path, BODY)).toEqual(path);
  });

  it('광장에서 모든 건물까지, 걸어서 오래 걸리지 않아야 한다', () => {
    VILLAGE_PLACES.forEach(({ size, x, z }) => {
      const front = { x, z: z + size.halfZ };

      // 초속 4m로 걸어 6초 안입니다.
      expect(Math.hypot(front.x - VILLAGE_PLAZA.x, front.z - VILLAGE_PLAZA.z)).toBeLessThan(24);
    });
  });

  it('건물과 나무, 등은 물에 잠기지 않아야 한다', () => {
    const corners = VILLAGE_PLACES.flatMap(({ size, x, z }) =>
      [-1, 1].flatMap(sideX =>
        [-1, 1].map(sideZ => ({ x: x + sideX * size.halfX, z: z + sideZ * size.halfZ })),
      ),
    );

    [...corners, ...VILLAGE_TREES, ...VILLAGE_LAMPS].forEach(spot =>
      expect(findRiver(spot).distance).toBeGreaterThan(VILLAGE_RIVER.halfWidth + 0.5),
    );
  });

  it('등과 의자, 나무는, 벽과의 사이로 사람이 지나갈 만큼 떨어져야 한다', () => {
    // 가까우면 한쪽에서 밀려난 사람이 다른 쪽 벽으로 들어갑니다. 나무 둥치와 의자의 반지름까지 넉넉히 잡습니다.
    [...VILLAGE_LAMPS, ...VILLAGE_BENCHES, ...VILLAGE_TREES, VILLAGE_SIGNPOST].forEach(spot =>
      VILLAGE_PLACES.forEach(({ size, x, z }) => {
        const gapX = Math.max(0, Math.abs(spot.x - x) - size.halfX);
        const gapZ = Math.max(0, Math.abs(spot.z - z) - size.halfZ);

        expect(Math.hypot(gapX, gapZ)).toBeGreaterThan(BODY * 2 + 0.7);
      }),
    );
  });

  it('길은, 다리를 지나 모든 건물 앞까지 막히지 않아야 한다', () => {
    VILLAGE_PATHS.forEach(({ points }) =>
      // 마지막 점은 문 밑이라 벽 속입니다.
      points.slice(0, -2).forEach(([x, z], index) => {
        const [nextX, nextZ] = points[index + 1];
        for (let step = 0; step < 1; step += 0.1) {
          const spot = { x: x + (nextX - x) * step, z: z + (nextZ - z) * step };
          if (!isInside(spot)) return;
          const pushed = pushOut(spot, BODY);

          expect(Math.hypot(pushed.x - spot.x, pushed.z - spot.z)).toBeLessThan(0.6);
        }
      }),
    );
  });
});

describe('heightAt', () => {
  it('단 앞의 흙은, 돌 밖으로 비어져 나오지 않게 평평해야 한다', () => {
    VILLAGE_LEDGES.forEach(({ base, front, halfX, top, x }) => {
      for (let spot = x - halfX; spot <= x + halfX; spot += 0.5) {
        expect(heightAt(spot, front + 0.02)).toBeCloseTo(base, 1);
        expect(heightAt(spot, front - LEDGE_DEPTH)).toBeCloseTo(top, 1);
      }
    });
  });

  it('건물이 선 자리와 광장은, 벽이 뜨거나 묻히지 않게 평평해야 한다', () => {
    VILLAGE_PLACES.forEach(({ floor, size, x, z }) =>
      [-1, 1].forEach(sideX =>
        [-1, 1].forEach(sideZ =>
          expect(heightAt(x + sideX * size.halfX, z + sideZ * size.halfZ)).toBeCloseTo(floor, 1),
        ),
      ),
    );
    expect(heightAt(VILLAGE_SPAWN.x, VILLAGE_SPAWN.z)).toBeCloseTo(VILLAGE_PLAZA.floor);
  });

  it('물의 가장자리까지, 땅이 물보다 낮아야 한다', () => {
    RIVER_LINE.filter(isInside).forEach(({ flow, level, x, z }) =>
      [-1, 0, 1].forEach(side => {
        const across = side * VILLAGE_RIVER.halfWidth;

        expect(heightAt(x + flow.z * across, z - flow.x * across)).toBeLessThan(level);
      }),
    );
  });

  it('강이 휘는 구간에서도 수면 양끝은 둑에 묻히고 가장자리의 수심은 얕아야 한다', () => {
    for (const [i, from] of RIVER_LINE.entries()) {
      const to = RIVER_LINE[i + 1];
      if (!to || !isInside(from)) continue;
      for (const side of [-1, 1]) {
        for (const width of [VILLAGE_RIVER.halfWidth, WATER_MESH_HALF_WIDTH]) {
          const a = besideRiver(from, width * side);
          const b = besideRiver(to, width * side);
          // 수면 메시의 두 행 사이도 검사해 굽은 곳에서 지형과 수면이 벌어지는 경우를 잡습니다.
          for (const t of [0, 0.25, 0.5, 0.75, 1]) {
            const level = from.level + (to.level - from.level) * t;
            const floor = heightAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
            if (width === WATER_MESH_HALF_WIDTH) expect(floor).toBeGreaterThan(level);
            else expect(Math.abs(floor - level)).toBeLessThan(0.055);
          }
        }
      }
    }
  });

  it('물에서 나올 때 둑을 밟기 직전에는 발목보다 얕아지고 물 밖에서는 잠기지 않아야 한다', () => {
    for (const point of RIVER_LINE.filter(isInside)) {
      for (const side of [-1, 1]) {
        /** 둑에서 물 쪽으로 들어간 거리(m)에 따른 실제 발밑 수심입니다. */
        const depth = (inward: number) => {
          const { x, z } = besideRiver(point, (VILLAGE_RIVER.halfWidth - inward) * side);
          return waterDepthAt(x, z, heightAt(x, z));
        };
        const shallow = depth(0.12);
        expect(shallow).toBeGreaterThan(0);
        expect(shallow).toBeLessThan(0.1);
        expect(depth(-0.25)).toBe(0);
      }
    }
  });

  it('땅의 끝을 벗어나도, 숫자를 돌려줘야 한다', () => {
    expect(Number.isFinite(heightAt(500, -500))).toBe(true);
  });
});

describe('다리', () => {
  it.each(VILLAGE_BRIDGES)('물 위에서는 바닥이 물보다 높고, 양 끝은 땅에 닿아야 한다', bridge => {
    expect(floorAt(bridge.x, bridge.z)).toBeGreaterThan(findRiver(bridge).level + 0.5);
    [-1, 1].forEach(end => {
      const { x, z } = fromBridge(bridge, { along: end * bridge.halfLength, side: 0 });

      const deck = deckAt(bridge, end * bridge.halfLength);
      expect(deck).toBeCloseTo(heightAt(x, z));
      // 입구 양쪽 난간에 붙어 걸어도 점프 없이 상판을 오르내릴 수 있어야 합니다.
      for (const side of [-1, 1]) {
        const corner = fromBridge(bridge, {
          along: end * bridge.halfLength,
          side: side * (bridge.halfWidth - BODY),
        });
        expect(Math.abs(deck - heightAt(corner.x, corner.z))).toBeLessThan(STEP_UP);
      }
      expect(findRiver({ x, z }).distance).toBeGreaterThan(VILLAGE_RIVER.halfWidth + 1);
    });
  });

  it.each(VILLAGE_BRIDGES)('난간에 몸이 겹치면, 다리 안쪽에 남아야 한다', bridge => {
    const spot = pushOut(fromBridge(bridge, { along: 0, side: bridge.halfWidth - 0.05 }), BODY);
    const { along, side } = toBridge(bridge, spot);

    expect(along).toBeCloseTo(0);
    expect(side).toBeCloseTo(bridge.halfWidth - BODY);
  });
});

describe('pushOut', () => {
  it('광장 소품은 발이 통과하지 않고 어귀에서 다리로 가는 가운데 길은 비워야 한다', () => {
    for (const item of PLAZA_FURNITURE) {
      const moved = pushOut({ x: item.x + 0.02, z: item.z }, BODY);
      expect(Math.hypot(moved.x - item.x, moved.z - item.z)).toBeGreaterThanOrEqual(
        item.radius + BODY - 1e-6,
      );
    }
    // 처음 선 곳에서 왼쪽 위로 곧장 걸으면 게시판이 나옵니다.
    for (let t = 0; t <= 5.5; t += 0.25) {
      const spot = { x: VILLAGE_SPAWN.x - t, z: VILLAGE_SPAWN.z - t };
      expect(pushOut(spot, BODY)).toEqual(spot);
    }
    for (let z = 1; z <= 11; z += 0.25) {
      for (const x of [-1, 0, 1]) expect(pushOut({ x, z }, BODY)).toEqual({ x, z });
    }
  });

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
    const spot = pushOut({ x: -200, z: 0 }, BODY);

    expect(Math.hypot(spot.x - VILLAGE_BOUNDS.x, spot.z - VILLAGE_BOUNDS.z)).toBeCloseTo(
      VILLAGE_BOUNDS.radius,
    );
  });
});

describe('isLabelBehindBuilding', () => {
  it('연구실 앞에서 돔 너머의 아틀리에 이름표는 가려지고 위나 옆으로 시선을 옮기면 보여야 한다', () => {
    const studio = VILLAGE_PLACES.find(place => place.id === 'studio')!;
    const point = { x: studio.x, y: studio.floor + studio.height + 0.5, z: studio.z };
    const eye = { x: 23, y: 2.25, z: 18 };

    expect(isLabelBehindBuilding(eye, point)).toBe(true);
    expect(isLabelBehindBuilding({ ...eye, y: 10 }, point)).toBe(false);
    expect(isLabelBehindBuilding({ ...eye, x: studio.x }, point)).toBe(false);
    expect(isLabelBehindBuilding({ ...eye, z: -5 }, point)).toBe(false);
  });
});

describe('isCovered', () => {
  it('갤러리 뒤 벽에 붙어 서면 머리 위 처마가 카메라를 가려야 한다', () => {
    const gallery = VILLAGE_PLACES.find(place => place.id === 'gallery');
    assert.isDefined(gallery);
    const { floor, size, x, z } = gallery;

    expect(isCovered(x, floor + 4.8, z - size.halfZ - BODY)).toBe(true);
  });

  it('이정표의 판은 뒤를 가리고, 판 밑의 기둥 옆은 트여 있어야 한다', () => {
    const { x, z } = VILLAGE_SIGNPOST;
    const ground = heightAt(x, z);

    expect(isCovered(x, ground + 1.65, z)).toBe(true);
    expect(isCovered(x + 0.4, ground + 0.6, z)).toBe(false);
  });

  it('땅속과 건물 속이면 가린 것이고, 그 위의 하늘이면 트인 것이어야 한다', () => {
    const [{ floor, height, x, z }] = VILLAGE_PLACES;

    expect(isCovered(VILLAGE_SPAWN.x, -1, VILLAGE_SPAWN.z)).toBe(true);
    expect(isCovered(x, floor + 2, z)).toBe(true);
    expect(isCovered(x, floor + height + 1, z)).toBe(false);
  });

  it('벽 밖으로 나온 지붕 속이면 가린 것이고, 그 처마 밑이면 트인 것이어야 한다', () => {
    VILLAGE_PLACES.filter(({ roof, size }) => roof.halfX > size.halfX).forEach(
      ({ floor, roof, x, z }) => {
        const eaves = x + roof.halfX - 0.02;

        expect(isCovered(eaves, floor + roof.from + 0.1, z)).toBe(true);
        expect(isCovered(eaves, floor + 1.25, z)).toBe(false);
      },
    );
  });

  it('나뭇잎 속이면 가린 것이고, 잎 밑의 줄기 옆이면 트인 것이어야 한다', () => {
    const [{ scale, x, z }] = VILLAGE_TREES;
    const ground = heightAt(x, z);

    expect(isCovered(x, ground + 2.5 * scale, z)).toBe(true);
    expect(isCovered(x + 0.8, ground + 1.25, z)).toBe(false);
  });
});
