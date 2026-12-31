/* @vitest-environment node */

import { toGround } from '@/entities/walker/model/walk';
import { WALK_CAMERA } from '@/entities/walker/model/walk-camera';
import { findArrivalSpot } from '@/widgets/village/model/village-arrival';
import {
  createFollowCamera,
  dragCamera,
  lookWithKeys,
  resolveVillageFrame,
  stepCamera,
  zoomCamera,
} from '@/widgets/village/model/village-camera';
import { heightAt } from '@/widgets/village/model/village-ground';
import { placeLeaves } from '@/widgets/village/model/village-leaves';
import {
  fromPlace,
  toPlace,
  VILLAGE_PLACES,
  VILLAGE_TREES,
} from '@/widgets/village/model/village-map';
import { isCovered } from '@/widgets/village/model/village-solids';
import {
  BODY_RADIUS,
  createVillageWalker,
  stepInVillage,
  VILLAGE_PACE,
} from '@/widgets/village/model/village-walk';

const FRAME = 1 / 60;

describe('resolveVillageFrame', () => {
  it('막대 뒤까지 그려 캔버스가 세로로 길어져도 보이는 화면이 가로면 첫 구도가 같아야 한다', () => {
    const visible = resolveVillageFrame(900, 600, 0);
    const extended = resolveVillageFrame(900, 936, 168);

    expect(extended.pitch).toBe(visible.pitch);
    expect(extended.yaw).toBe(visible.yaw);
    expect(extended.fov).toBeGreaterThan(visible.fov);
    expect(visible.fov).toBeCloseTo(WALK_CAMERA.fov.landscape);
  });

  it('세로 화면에서는 이장실 쪽을 향하고 세로 시야각을 사용해야 한다', () => {
    const portrait = resolveVillageFrame(390, 844, 0);

    expect(portrait.yaw).toBeGreaterThan(0);
    expect(portrait.fov).toBeCloseTo(WALK_CAMERA.fov.portrait);
  });
});

describe('toGround', () => {
  it('화면 위로 밀면, 카메라가 보는 쪽으로 가야 한다', () => {
    const north = toGround(0, { x: 0, y: 1 });
    expect(north.x).toBeCloseTo(0);
    expect(north.z).toBeCloseTo(-1);

    const turned = toGround(Math.PI / 2, { x: 0, y: 1 });
    expect(turned.x).toBeCloseTo(-1);
    expect(turned.z).toBeCloseTo(0);
  });

  it.each(['office', 'lab'] as const)(
    '%s 앞에 도착해 화면 위로 걸으면 문 중앙에서 멈춰야 한다',
    id => {
      const place = VILLAGE_PLACES.find(place => place.id === id)!;
      const walker = createVillageWalker(findArrivalSpot(id));
      const camera = createFollowCamera(walker);
      const seconds = 2 / VILLAGE_PACE.walk.speed;
      for (let frame = 0; frame < seconds / FRAME; frame += 1) {
        const move = toGround(camera.yaw, { x: 0, y: 1 });
        stepInVillage(walker, { isRunning: false, jump: false, move }, FRAME);
        stepCamera(camera, walker, FRAME, true);
      }

      const local = toPlace(place, walker);
      expect(local.x).toBeCloseTo(place.door.x);
      expect(local.z).toBeCloseTo(place.size.halfZ + BODY_RADIUS);
    },
  );

  it('화면 오른쪽으로 밀면, 카메라의 오른쪽으로 가야 한다', () => {
    expect(toGround(0, { x: 1, y: 0 }).x).toBeCloseTo(1);
    expect(toGround(Math.PI / 2, { x: 1, y: 0 }).z).toBeCloseTo(-1);
  });
});

describe('stepCamera', () => {
  it('처음에는, 걷는 사람의 뒤쪽 위에 있어야 한다', () => {
    const walker = createVillageWalker();
    const position = stepCamera(createFollowCamera(walker), walker, FRAME, true);

    expect(position.z).toBeGreaterThan(walker.z + 4);
    expect(position.y).toBeGreaterThan(walker.y + 1);
  });

  it('광장에서 바라보는 방향이 달라도 로비처럼 같은 거리와 각도에서 캐릭터를 따라가야 한다', () => {
    const { above, ahead, distance, pitch } = WALK_CAMERA;
    for (const heading of [Math.PI, Math.PI / 2]) {
      const walker = createVillageWalker({ ...findArrivalSpot('plaza'), heading });
      const eye = stepCamera(createFollowCamera(walker), walker, FRAME, false);
      expect(eye.pitch).toBeCloseTo(pitch);
      expect(eye.y - walker.y).toBeCloseTo(above + distance * Math.sin(pitch));
      expect(Math.hypot(eye.x - walker.x, eye.z - walker.z)).toBeCloseTo(
        distance * Math.cos(pitch) - ahead,
      );
    }
  });

  it('광장에서 최대로 당겨도 가로 화면 아래에 발이 잘리지 않아야 한다', () => {
    const walker = createVillageWalker(findArrivalSpot('plaza'));
    const camera = createFollowCamera(walker);
    zoomCamera(camera, 10);
    const eye = stepCamera(camera, walker, FRAME, false);
    const bottom = Math.atan2(eye.y - walker.y, eye.z - walker.z) - eye.pitch;
    expect(bottom).toBeLessThan((WALK_CAMERA.fov.landscape * Math.PI) / 360);
  });

  /** 갤러리 뒤에서 북쪽을 보는 사람입니다. 남쪽에 있는 카메라를 건물이 가립니다. */
  const standBehindGallery = (gap: number) => {
    const [{ size, x, z }] = VILLAGE_PLACES;
    const spot = { x, z: z - size.halfZ - gap };

    return { ...createVillageWalker(), ...spot, heading: Math.PI, y: heightAt(spot.x, spot.z) };
  };

  it('건물이 가리면, 다가가지 않고 지붕 위로 올라가 내려다봐야 한다', () => {
    const [{ floor, height }] = VILLAGE_PLACES;

    [2, BODY_RADIUS].forEach(gap => {
      const walker = standBehindGallery(gap);
      const camera = createFollowCamera(walker);
      zoomCamera(camera, 10);
      const { pitch, y } = stepCamera(camera, walker, FRAME, true);

      expect(pitch).toBeGreaterThan(1);
      expect(y).toBeGreaterThan(floor + height);
    });
  });

  it.each(VILLAGE_PLACES)(
    '$id 뒷벽의 처마 밑에 서도, 카메라에서 캐릭터까지 트여 있어야 한다',
    place => {
      const spot = fromPlace(place, { x: 0, z: -place.size.halfZ - BODY_RADIUS });
      const walker = createVillageWalker({
        ...spot,
        heading: Math.PI + (place.turn * Math.PI) / 180,
      });
      const eye = stepCamera(createFollowCamera(walker), walker, FRAME, true);
      const head = walker.y + 1.25;

      for (let share = 0.05; share <= 1; share += 0.05)
        expect(
          isCovered(
            spot.x + (eye.x - spot.x) * share,
            head + (eye.y - head) * share,
            spot.z + (eye.z - spot.z) * share,
          ),
        ).toBe(false);
    },
  );

  it('건물 뒤로 들어가면 바로 바뀌지 않고 이어서 올라가고, 나오면 고른 각도로 돌아와야 한다', () => {
    const open = createVillageWalker();
    const camera = createFollowCamera(open);
    const { pitch: chosen } = stepCamera(camera, open, FRAME, false);
    const hidden = standBehindGallery(1);
    const step = (walker: typeof open, seconds: number) => {
      let pitch = 0;
      for (let time = 0; time < seconds; time += FRAME)
        ({ pitch } = stepCamera(camera, walker, FRAME, false));

      return pitch;
    };

    expect(step(hidden, FRAME)).toBeLessThan(chosen + 0.4);
    expect(step(hidden, 1)).toBeGreaterThan(1);
    // 나무 사이를 지날 때 출렁이지 않게, 트여도 잠깐은 그대로입니다.
    expect(step(open, 0.2)).toBeGreaterThan(1);
    expect(step(open, 4)).toBeCloseTo(chosen, 2);
  });

  it('나무 밑에 서도, 캐릭터가 화면을 가릴 만큼 다가가지 않아야 한다', () => {
    VILLAGE_TREES.slice(0, 5).forEach(({ x, z }) => {
      const spot = { x: x + 0.7, z };
      const walker = { ...createVillageWalker(), ...spot, y: heightAt(spot.x, spot.z) };
      const position = stepCamera(createFollowCamera(walker), walker, FRAME, true);

      expect(
        Math.hypot(position.x - spot.x, position.z - spot.z, position.y - walker.y),
      ).toBeGreaterThan(5);
    });
  });

  it('나뭇잎 밑에서 낮아진 채로 더 낮게 끌어도, 하늘을 올려다보지 않아야 한다', () => {
    const [{ x, z }] = VILLAGE_TREES;
    const spot = { x: x + 0.8, z };
    const walker = {
      ...createVillageWalker(),
      ...spot,
      heading: Math.PI,
      y: heightAt(spot.x, spot.z),
    };
    const camera = createFollowCamera(walker);
    dragCamera(camera, 0, 9999, 800);
    const { pitch } = stepCamera(camera, walker, FRAME, false);
    // 위가 잎으로 막혀, 고른 각도보다 낮아져 있습니다.
    expect(pitch).toBeLessThan(camera.pitch);

    dragCamera(camera, 0, -9999, 800);
    const { pitch: lowest } = stepCamera(camera, walker, FRAME, false);
    expect(lowest).toBeGreaterThan(0);

    // 다시 올리면 멈춰 있지 않고 바로 따라옵니다.
    dragCamera(camera, 0, 30, 800);
    expect(stepCamera(camera, walker, FRAME, false).pitch).toBeGreaterThan(lowest + 0.1);
  });

  it('잎의 가장자리가 가려도, 카메라에서 캐릭터까지 트인 각도를 찾아야 한다', () => {
    const [tree] = VILLAGE_TREES;
    const [edge] = placeLeaves(tree, 0);
    // 잎 덩이의 바깥쪽 끝이 머리 위에 걸치는 자리입니다.
    const spot = { x: tree.x + edge.at[0] + edge.radius * 0.8, z: tree.z };
    const walker = {
      ...createVillageWalker(),
      ...spot,
      heading: Math.PI,
      y: heightAt(spot.x, spot.z),
    };
    const camera = createFollowCamera(walker);
    dragCamera(camera, 0, 9999, 800);
    const eye = stepCamera(camera, walker, FRAME, false);
    const head = walker.y + 1.25;

    for (let share = 0.05; share <= 1; share += 0.05)
      expect(
        isCovered(
          spot.x + (eye.x - spot.x) * share,
          head + (eye.y - head) * share,
          spot.z + (eye.z - spot.z) * share,
        ),
      ).toBe(false);
  });

  it('손으로 끌면, 그 각도로 바로 따라야 한다', () => {
    const walker = createVillageWalker();
    const camera = createFollowCamera(walker);
    const before = stepCamera(camera, walker, FRAME, false).pitch;
    dragCamera(camera, 0, 80, 800);

    expect(stepCamera(camera, walker, FRAME, false).pitch).toBeGreaterThan(before + 0.2);
  });

  it('제자리에서 뛰면, 화면이 함께 튀지 않아야 한다', () => {
    const walker = createVillageWalker();
    const camera = createFollowCamera(walker);
    const { y } = stepCamera(camera, walker, FRAME, true);
    const jumping = { ...walker, isGrounded: false, y: walker.y + 0.9 };

    expect(stepCamera(camera, jumping, FRAME, true).y).toBeCloseTo(y);
  });

  it('옆으로 걸으면 따라 돌지만, 움직임 줄이기 설정이면 돌지 않아야 한다', () => {
    const walker = {
      ...createVillageWalker(),
      heading: Math.PI / 2,
      velocity: { x: VILLAGE_PACE.walk.speed, y: 0, z: 0 },
    };
    const following = { ...createFollowCamera(createVillageWalker()) };
    const calm = { ...following };
    stepCamera(following, walker, 0.1, true);
    stepCamera(calm, walker, 0.1, false);

    expect(following.yaw).toBeLessThan(0);
    expect(calm.yaw).toBe(0);
  });

  it('손으로 돌린 직후에는, 저절로 되돌아가지 않아야 한다', () => {
    const walker = {
      ...createVillageWalker(),
      heading: Math.PI / 2,
      velocity: { x: VILLAGE_PACE.walk.speed, y: 0, z: 0 },
    };
    const camera = createFollowCamera(createVillageWalker());
    dragCamera(camera, 40, 0, 800);
    const { yaw } = camera;
    stepCamera(camera, walker, 0.1, true);

    expect(camera.yaw).toBe(yaw);
  });
});

describe('lookWithKeys', () => {
  it('오른쪽 키를 누르고 있으면, 보는 쪽이 오른쪽으로 돌고 저절로 되돌아가지 않아야 한다', () => {
    const camera = createFollowCamera(createVillageWalker());
    lookWithKeys(camera, { turn: 1, zoom: 0 }, 0.2);

    expect(toGround(camera.yaw, { x: 0, y: 1 }).x).toBeGreaterThan(0.1);
    expect(camera.idle).toBe(0);
  });

  it('확대 키를 누르고 있으면, 다가가되 돌지는 않아야 한다', () => {
    const camera = createFollowCamera(createVillageWalker());
    const { yaw, zoom } = camera;
    lookWithKeys(camera, { turn: 0, zoom: 1 }, 0.2);

    expect(camera.zoom).toBeLessThan(zoom);
    expect(camera.yaw).toBe(yaw);
  });
});

describe('dragCamera, zoomCamera', () => {
  it('아무리 끌거나 벌려도, 땅 밑으로 내려가거나 끝없이 멀어지지 않아야 한다', () => {
    const camera = createFollowCamera(createVillageWalker());
    dragCamera(camera, 0, -9999, 800);
    zoomCamera(camera, 0.001);
    expect(camera.pitch).toBeGreaterThan(0);
    expect(camera.zoom).toBeLessThan(20);

    dragCamera(camera, 0, 9999, 800);
    zoomCamera(camera, 1000);
    expect(camera.pitch).toBeLessThan(Math.PI / 2);
    expect(camera.zoom).toBeGreaterThan(1);
  });
});
