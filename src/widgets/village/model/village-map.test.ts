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
  CAMP_LOGS,
  CAMPFIRE,
  fromPlace,
  LEDGE_DEPTH,
  LEDGE_STAIRS,
  PHOTO_BOOTH,
  PLAZA_FURNITURE,
  toPlace,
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
  type VillagePlace,
} from '@/widgets/village/model/village-map';
import {
  findRiver,
  RIVER_LINE,
  VILLAGE_RIVER,
  WATER_MESH_HALF_WIDTH,
} from '@/widgets/village/model/village-river';
import { besideRiver } from '@/widgets/village/model/village-rocks';
import { isCovered, pushOut, VILLAGE_SOLIDS } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS as BODY } from '@/widgets/village/model/village-walk';

const isInside = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z) < VILLAGE_BOUNDS.radius;

/** 건물이 돌아간 방향을 따라 바닥 네 모서리의 월드 좌표를 구합니다. */
const placeCorners = (place: VillagePlace) =>
  [-1, 1].flatMap(sideX =>
    [-1, 1].map(sideZ =>
      fromPlace(place, { x: sideX * place.size.halfX, z: sideZ * place.size.halfZ }),
    ),
  );

/** 출발점을 지나는 굽은 길을 찾습니다. */
const entrancePath = () => {
  const approach = VILLAGE_PATHS.find(({ points, width }) =>
    points.some(([x, z]) => Math.hypot(x - VILLAGE_SPAWN.x, z - VILLAGE_SPAWN.z) < width / 2),
  );
  assert.isDefined(approach);
  return approach;
};

describe('배치', () => {
  it('사무실과 아틀리에는 오른쪽 길로, 연구실은 왼쪽 광장으로 입구가 열려야 한다', () => {
    for (const place of VILLAGE_PLACES) {
      const front = fromPlace(place, { x: 0, z: 1 });
      const side = { office: 1, studio: 1, lab: -1, gallery: 0, board: 0 }[place.id];
      expect(Math.sign(front.x - place.x), place.id).toBe(side);
      expect(front.z).toBeGreaterThan(place.z);
    }
  });

  it('같은 반경에서 아틀리에 주변과 갤러리 뒤쪽은 광장보다 나무가 많아야 한다', () => {
    const studio = VILLAGE_PLACES.find(place => place.id === 'studio')!;
    const gallery = VILLAGE_PLACES.find(place => place.id === 'gallery')!;
    /** 광장 두 개 폭 안에 들어오는 나무를 세어 지역별 밀도를 비교합니다. */
    const grove = (center: { x: number; z: number }) =>
      VILLAGE_TREES.filter(
        tree => Math.hypot(tree.x - center.x, tree.z - center.z) <= VILLAGE_PLAZA.radius * 2,
      );
    const plaza = grove(VILLAGE_PLAZA);
    expect(grove(studio).length).toBeGreaterThan(plaza.length);
    expect(grove(gallery).filter(tree => tree.z < gallery.z).length).toBeGreaterThan(plaza.length);
  });

  it('광장 왼쪽 아래 어귀에서 시작하면 왼편에 사무실이 있고 흙길은 시작선 뒤로도 이어져야 한다', () => {
    const office = VILLAGE_PLACES.find(place => place.id === 'office')!;
    expect(office.x).toBeLessThan(VILLAGE_SPAWN.x);
    expect(office.z).toBeLessThan(VILLAGE_SPAWN.z);
    expect(VILLAGE_SPAWN.x).toBeLessThan(VILLAGE_PLAZA.x);
    expect(VILLAGE_SPAWN.z).toBeGreaterThan(VILLAGE_PLAZA.z + VILLAGE_PLAZA.radius);
    expect(entrancePath().points.some(([, z]) => z > VILLAGE_SPAWN.z)).toBe(true);
  });

  it('어귀의 굽은 길 양옆에는 시작점 가까이 가로수가 이어져야 한다', () => {
    const { points, width } = entrancePath();
    const sides = { left: 0, right: 0 };
    for (const { x, z } of VILLAGE_TREES) {
      if (z < VILLAGE_SPAWN.z - 4 || z > VILLAGE_SPAWN.z + 5) continue;
      // 길이 굽어도 줄기와 같은 z에서 길의 중심을 찾아 좌우를 구분합니다.
      const index = points.findIndex(([, end], i) => i > 0 && points[i - 1][1] >= z && end < z);
      if (index < 0) continue;
      const [ax, az] = points[index - 1];
      const [bx, bz] = points[index];
      const offset = x - (ax + ((z - az) / (bz - az)) * (bx - ax));
      if (Math.abs(offset) < width / 2 || Math.abs(offset) > 3.5) continue;
      sides[offset < 0 ? 'left' : 'right'] += 1;
    }
    expect(sides.left).toBeGreaterThanOrEqual(2);
    expect(sides.right).toBeGreaterThanOrEqual(2);
  });

  it('광장에서 북쪽을 보면 다리 양 끝과 계단, 갤러리 정문이 한 줄에 있어야 한다', () => {
    const gallery = VILLAGE_PLACES.find(place => place.id === 'gallery')!;
    const [bridge] = VILLAGE_BRIDGES;
    for (const end of [-1, 1]) {
      const { x, z } = fromBridge(bridge, { along: end * bridge.halfLength, side: 0 });
      expect(x).toBeCloseTo(VILLAGE_PLAZA.x);
      expect(z).toBeLessThan(VILLAGE_PLAZA.z);
      expect(z).toBeGreaterThan(gallery.z);
    }
    expect(LEDGE_STAIRS.x).toBeCloseTo(VILLAGE_PLAZA.x);
    expect(fromPlace(gallery, { x: gallery.door.x, z: gallery.size.halfZ }).x).toBeCloseTo(
      VILLAGE_PLAZA.x,
    );
  });

  it('아틀리에 쪽 강가에는 모닥불이 있고 방명록과 연구실 사이에는 포토부스가 있어야 한다', () => {
    const studio = VILLAGE_PLACES.find(place => place.id === 'studio')!;
    const board = VILLAGE_PLACES.find(place => place.id === 'board')!;
    const lab = VILLAGE_PLACES.find(place => place.id === 'lab')!;
    expect(CAMPFIRE.x).toBeGreaterThan(studio.x);
    expect(CAMPFIRE.x).toBeLessThan(VILLAGE_PLAZA.x);
    expect(findRiver(studio).z).toBeLessThan(studio.z);
    expect(board.x).toBeGreaterThan(VILLAGE_PLAZA.x);
    expect(PHOTO_BOOTH.x).toBeGreaterThan(board.x);
    expect(PHOTO_BOOTH.x).toBeLessThan(lab.x);
  });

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
    VILLAGE_PLACES.forEach(place => {
      const front = fromPlace(place, { x: place.door.x, z: place.size.halfZ });

      // 초속 4m로 걸어 6초 안입니다.
      expect(Math.hypot(front.x - VILLAGE_PLAZA.x, front.z - VILLAGE_PLAZA.z)).toBeLessThan(24);
    });
  });

  it('건물과 나무, 등, 강변의 소품은 물에 잠기지 않아야 한다', () => {
    const corners = VILLAGE_PLACES.flatMap(placeCorners);

    const spots = [
      ...corners,
      ...VILLAGE_TREES,
      ...VILLAGE_LAMPS,
      PHOTO_BOOTH,
      CAMPFIRE,
      ...CAMP_LOGS,
    ];
    for (const spot of spots) {
      expect(findRiver(spot).distance, `(${spot.x}, ${spot.z})`).toBeGreaterThan(
        VILLAGE_RIVER.halfWidth + 0.5,
      );
    }
  });

  it('마을 안쪽 나무는 외곽 경계를 따라 걷는 사람과 겹치지 않아야 한다', () => {
    const { x, z, radius } = VILLAGE_BOUNDS;
    for (const tree of VILLAGE_TREES) {
      const gap = radius - Math.hypot(tree.x - x, tree.z - z);
      if (gap < 0 || tree.z > VILLAGE_SPAWN.z) continue;
      const trunk = VILLAGE_SOLIDS.find(solid => solid.x === tree.x && solid.z === tree.z);
      assert(trunk?.kind === 'circle');
      expect.soft(gap, `(${tree.x}, ${tree.z})`).toBeGreaterThanOrEqual(trunk.radius + BODY);
    }
  });

  it('등과 의자, 나무는, 벽과의 사이로 사람이 지나갈 만큼 떨어져야 한다', () => {
    // 가까우면 한쪽에서 밀려난 사람이 다른 쪽 벽으로 들어갑니다. 나무 둥치와 의자의 반지름까지 넉넉히 잡습니다.
    [...VILLAGE_LAMPS, ...VILLAGE_BENCHES, ...VILLAGE_TREES, VILLAGE_SIGNPOST].forEach(spot =>
      VILLAGE_PLACES.forEach(place => {
        const { id, size } = place;
        const { x, z } = toPlace(place, spot);
        const gapX = Math.max(0, Math.abs(x) - size.halfX);
        const gapZ = Math.max(0, Math.abs(z) - size.halfZ);

        expect(Math.hypot(gapX, gapZ), `${id} 옆 (${spot.x}, ${spot.z})`).toBeGreaterThan(
          BODY * 2 + 0.7,
        );
      }),
    );
  });

  it.each(VILLAGE_PLACES)('$id 쪽 샛길은 문 앞까지 점프 없이 걸어갈 수 있어야 한다', place => {
    const path = VILLAGE_PATHS.find(({ points, width }) => {
      const [[ax, az], [bx, bz]] = points.slice(-2);
      const start = toPlace(place, { x: ax, z: az });
      const end = toPlace(place, { x: bx, z: bz });
      // 문 앞에서 바로 걸어 나와도 마지막 구간 내내 몸이 길 안쪽에 남아야 합니다.
      const front = place.size.halfZ + BODY;
      return (
        start.z > front &&
        end.z <= front &&
        [start, end].every(({ x }) => Math.abs(x - place.door.x) + BODY <= width / 2)
      );
    });

    assert.isDefined(path);
    // 길 끝은 벽 안에 놓일 수도 있어 문턱에서 몸 반경만큼 떨어진 자리까지만 걷습니다.
    const door = fromPlace(place, { x: place.door.x, z: place.size.halfZ + BODY });
    const route = [...path.points.slice(0, -1), [door.x, door.z]];
    route.slice(1).forEach(([x, z], i) => {
      const [ax, az] = route[i];
      const samples = Math.ceil(Math.hypot(x - ax, z - az) / BODY);
      let previous = floorAt(ax, az);
      for (let step = 1; step <= samples; step++) {
        const t = step / samples;
        const floor = floorAt(ax + (x - ax) * t, az + (z - az) * t);
        expect(Math.abs(floor - previous)).toBeLessThanOrEqual(STEP_UP);
        previous = floor;
      }
    });
  });

  it('길은, 다리를 지나 모든 건물 앞까지 막히지 않아야 한다', () => {
    VILLAGE_PATHS.forEach(({ points }) =>
      // 마지막 점은 문 밑이라 벽 속입니다.
      points.slice(0, -2).forEach(([x, z], index) => {
        const [nextX, nextZ] = points[index + 1];
        for (let step = 0; step < 1; step += 0.1) {
          const spot = { x: x + (nextX - x) * step, z: z + (nextZ - z) * step };
          if (!isInside(spot) || spot.z > VILLAGE_SPAWN.z) continue;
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
    VILLAGE_PLACES.forEach(place =>
      placeCorners(place).forEach(({ x, z }) =>
        expect(heightAt(x, z), place.id).toBeCloseTo(place.floor, 1),
      ),
    );
    const { x, z, radius, floor } = VILLAGE_PLAZA;
    expect(heightAt(x, z)).toBeCloseTo(floor);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      expect(
        heightAt(x + Math.cos(angle) * radius * 0.8, z + Math.sin(angle) * radius * 0.8),
      ).toBeCloseTo(floor);
    }
  });

  it.each([
    { id: 'studio', steps: 2 },
    { id: 'gallery', steps: 6 },
  ])(
    '$id 문 앞은 광장보다 한 번에 오를 수 있는 단차의 $steps배 이상 높아야 한다',
    ({ id, steps }) => {
      const place = VILLAGE_PLACES.find(place => place.id === id)!;
      const door = fromPlace(place, { x: place.door.x, z: place.size.halfZ + BODY });
      expect(floorAt(door.x, door.z) - VILLAGE_PLAZA.floor).toBeGreaterThanOrEqual(steps * STEP_UP);
    },
  );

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
  it('포토부스와 모닥불, 통나무가 있는 곳에는 몸이 파고들지 않아야 한다', () => {
    for (const { x, z } of [PHOTO_BOOTH, CAMPFIRE, ...CAMP_LOGS]) {
      const pushed = pushOut({ x, z }, BODY);
      expect(Math.hypot(pushed.x - x, pushed.z - z)).toBeGreaterThan(BODY);
    }
  });

  it('광장 소품은 통과하지 않고 광장에서 방명록과 다리로 가는 길은 트여 있어야 한다', () => {
    for (const item of PLAZA_FURNITURE) {
      const moved = pushOut({ x: item.x + 0.02, z: item.z }, BODY);
      expect(Math.hypot(moved.x - item.x, moved.z - item.z)).toBeGreaterThanOrEqual(
        item.radius + BODY - 1e-6,
      );
    }
    // 광장에서 방명록 문 앞까지 걸어갑니다.
    const board = VILLAGE_PLACES.find(place => place.id === 'board')!;
    for (let step = 0; step <= 20; step += 1) {
      const t = step / 20;
      const spot = {
        x: VILLAGE_PLAZA.x + (board.x - VILLAGE_PLAZA.x) * t,
        z: VILLAGE_PLAZA.z + (board.z + board.size.halfZ + 1 - VILLAGE_PLAZA.z) * t,
      };
      expect(pushOut(spot, BODY)).toEqual(spot);
    }
    for (let z = 1; z <= 11; z += 0.25) {
      for (const x of [-1, 0, 1]) expect(pushOut({ x, z }, BODY)).toEqual({ x, z });
    }
  });

  it('빈 땅이면, 가려던 자리에 그대로 서야 한다', () => {
    expect(pushOut(VILLAGE_SPAWN, BODY)).toEqual(VILLAGE_SPAWN);
  });

  it.each(VILLAGE_PLACES)(
    '$id 앞벽으로 들어가면, 벽을 따라 미끄러지지 않고 수직으로 밀려나야 한다',
    place => {
      const inside = fromPlace(place, { x: 1, z: place.size.halfZ - 0.1 });
      const spot = toPlace(place, pushOut(inside, BODY));

      expect(spot.x).toBeCloseTo(1, 8);
      expect(spot.z).toBeCloseTo(place.size.halfZ + BODY, 8);
    },
  );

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
    VILLAGE_PLACES.filter(({ roof, size }) => roof.halfX > size.halfX).forEach(place => {
      const { floor, roof } = place;
      const { x, z } = fromPlace(place, { x: roof.halfX - 0.02, z: 0 });

      expect(isCovered(x, floor + roof.from + 0.1, z), place.id).toBe(true);
      expect(isCovered(x, floor + 1.25, z), place.id).toBe(false);
    });
  });

  it('나뭇잎 속이면 가린 것이고, 잎 밑의 줄기 옆이면 트인 것이어야 한다', () => {
    const [{ scale, x, z }] = VILLAGE_TREES;
    const ground = heightAt(x, z);

    expect(isCovered(x, ground + 2.5 * scale, z)).toBe(true);
    expect(isCovered(x + 0.8, ground + 1.25, z)).toBe(false);
  });
});

it('강의 굽은 구간에서도 가장 가까운 점까지 거리는 미터 단위이고 물높이는 선분을 따라 이어져야 한다', () => {
  const from = RIVER_LINE[34];
  const to = RIVER_LINE[35];
  const x = (from.x + to.x) / 2;
  const z = (from.z + to.z) / 2;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const k = 0.2 / Math.hypot(dx, dz);
  const nearest = findRiver({ x: x - dz * k, z: z + dx * k });
  expect(nearest.distance).toBeCloseTo(0.2, 8);
  expect(nearest.level).toBeCloseTo((from.level + to.level) / 2, 8);
  expect(nearest.x).toBeCloseTo(x, 8);
  expect(nearest.z).toBeCloseTo(z, 8);
});
