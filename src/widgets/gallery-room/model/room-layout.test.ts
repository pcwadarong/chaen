/* @vitest-environment node */

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import {
  clampPan,
  clampYaw,
  clampZoom,
  hangWorks,
  resistYaw,
  resolveCutDistance,
  resolveFigureDistance,
  resolveFocusDistance,
  resolveFollowTarget,
  resolveFrame,
  resolveNextIndex,
  resolveOverviewDistance,
} from '@/widgets/gallery-room/model/room-layout';
import type { RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import { projectPoint, resolvePose } from '@/widgets/gallery-room/model/room-view';
import { keepInRoom } from '@/widgets/gallery-room/model/room-walk';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';

const {
  bounds: COMMERCIAL_BOUNDS,
  camera: COMMERCIAL_CAMERA,
  figure: COMMERCIAL_FIGURE,
  panLimit: COMMERCIAL_PAN_LIMIT,
  slots: COMMERCIAL_SLOTS,
} = COMMERCIAL_ROOM_SPEC;

const createItems = (count: number): GalleryRoomItem[] =>
  Array.from({ length: count }, (_, index) => ({
    aspect: 1,
    description: '',
    fullSrc: '',
    id: String(index),
    period: '',
    slotId: COMMERCIAL_SLOTS[index]?.id ?? null,
    title: '',
    thumbSrc: '',
    wallSrc: '',
  }));

const TAN = Math.tan((COMMERCIAL_CAMERA.fov * Math.PI) / 360);

/**
 * 커머셜 관의 자리에 작품을 겁니다.
 */
const hang = (items: GalleryRoomItem[]) => hangWorks(COMMERCIAL_SLOTS, items);

describe('hangWorks', () => {
  it('가운데 자리가 비어 있으면, 당겨 채우지 않고 정한 자리에 걸어야 한다', () => {
    const [first, , third] = createItems(3);
    const { slots, works } = hang([first, third]);

    expect(works.map(({ slot }) => slot.id)).toEqual(['back1', 'back3']);
    expect(slots.slice(0, 3).map(({ id }) => id)).toEqual(['back1', 'back3', 'back2']);
  });

  it('자리의 번호와 작품의 번호가, 걸린 작품에서는 같아야 한다', () => {
    const { items, slots, works } = hang(createItems(5).reverse());

    works.forEach(({ item, slot }, index) => {
      expect(items[index]).toBe(item);
      expect(slots[index]).toBe(slot);
    });
    expect(slots).toHaveLength(COMMERCIAL_SLOTS.length);
  });

  it('자리가 없는 작품이면, 벽에 걸지 않고 넘겨 보는 끝에 두어야 한다', () => {
    const { items, works } = hang(createItems(30));

    expect(works).toHaveLength(21);
    expect(items.map(({ id }) => id)).toEqual(Array.from({ length: 30 }, (_, i) => String(i)));
  });

  it('모르는 자리에 걸린 작품이면, 벽에 걸지 않아야 한다', () => {
    const [item] = createItems(1);
    const { items, works } = hang([{ ...item, slotId: 'nowhere' }]);

    expect(works).toEqual([]);
    expect(items).toHaveLength(1);
  });
});

describe('resolveFrame', () => {
  it.each([0.2, 0.7, 1, 1.6, 5])(
    '작품 비율이 %s이면, 자르지 않고 네 변의 여백이 같은 액자를 자리 안에 만들어야 한다',
    aspect => {
      COMMERCIAL_SLOTS.forEach(slot => {
        const { art, height, width } = resolveFrame(slot, aspect);
        const border = 2 * (slot.style.mat + slot.style.width);

        expect(art.width / art.height).toBeCloseTo(aspect);
        expect(width - art.width).toBeCloseTo(border);
        expect(height - art.height).toBeCloseTo(border);
        expect(Math.max(height, width)).toBeCloseTo(slot.size);
      });
    },
  );

  it('큰 액자는 비율이 달라도 위쪽 선이 같고, 판대의 액자는 가운데가 같아야 한다', () => {
    const [large, small] = ['back1', 'grid1'].map(
      id => COMMERCIAL_SLOTS.find(slot => slot.id === id) ?? COMMERCIAL_SLOTS[0],
    );
    const tops = [0.6, 1.7].map(aspect => {
      const { height, position } = resolveFrame(large, aspect);

      return position[1] + height / 2;
    });

    expect(tops[0]).toBeCloseTo(tops[1]);
    expect(resolveFrame(small, 0.6).position[1]).toBe(resolveFrame(small, 1.7).position[1]);
  });
});

describe('액자 자리', () => {
  it.each([0.5, 1, 2])('작품 비율이 %s이면, 같은 벽의 액자끼리 겹치지 않아야 한다', aspect => {
    COMMERCIAL_SLOTS.forEach((slot, index) => {
      const frame = resolveFrame(slot, aspect);

      COMMERCIAL_SLOTS.slice(index + 1)
        .filter(other => other.id.replace(/\d+/, '') === slot.id.replace(/\d+/, ''))
        .forEach(other => {
          const next = resolveFrame(other, aspect);
          const along = Math.hypot(
            frame.position[0] - next.position[0],
            frame.position[2] - next.position[2],
          );
          const isBeside = along >= (frame.width + next.width) / 2;
          const isAbove =
            Math.abs(frame.position[1] - next.position[1]) >= (frame.height + next.height) / 2;

          expect(isBeside || isAbove).toBe(true);
        });
    });
  });

  it('마주 보고 왼쪽부터 번호를 매겨, 다음 작품은 오른쪽에 있어야 한다', () => {
    ['back', 'right', 'left', 'partL', 'partR'].forEach(wall => {
      const slots = COMMERCIAL_SLOTS.filter(({ id }) => id.replace(/\d+/, '') === wall);
      const toRight = ({ position: [x, , z], rotationY }: (typeof slots)[number]) =>
        x * Math.cos(rotationY) - z * Math.sin(rotationY);

      slots.slice(1).forEach((slot, index) => {
        expect(toRight(slot)).toBeGreaterThan(toRight(slots[index]));
      });
    });
  });
});

describe('카메라', () => {
  it.each([0.51, 1, 1.81])('화면 비율이 %s이면, 정면 시점에 액자 전체가 들어와야 한다', aspect => {
    COMMERCIAL_SLOTS.forEach(slot => {
      const frame = resolveFrame(slot, 1.4);
      const distance = resolveFocusDistance(COMMERCIAL_CAMERA, frame, aspect);

      expect(distance * TAN).toBeGreaterThan(frame.height / 2);
      expect(distance * TAN * aspect).toBeGreaterThan(frame.width / 2);
      expect(resolveCutDistance(slot, distance)).toBeLessThan(distance);
    });
  });

  it.each([0.45, 1, 1.81])(
    '화면 비율이 %s이고 카메라와 액자 사이에 파티션이 있으면, 파티션까지 걷어내야 한다',
    aspect => {
      const right = COMMERCIAL_SLOTS.filter(({ id }) => id.startsWith('right'));

      right.forEach(slot => {
        const distance = resolveFocusDistance(COMMERCIAL_CAMERA, resolveFrame(slot, 1), aspect);
        const partitionDistance = distance - (COMMERCIAL_BOUNDS.right - 1.69);

        if (partitionDistance > 0)
          expect(resolveCutDistance(slot, distance)).toBeGreaterThan(partitionDistance + 0.35);
      });
    },
  );

  it.each([0.45, 1, 1.81])(
    '화면 비율이 %s이면, 피규어의 머리끝과 발끝이 다 들어와야 한다',
    aspect => {
      const distance = resolveFigureDistance(COMMERCIAL_CAMERA, COMMERCIAL_FIGURE, aspect);

      expect(distance * TAN).toBeGreaterThan(COMMERCIAL_FIGURE.height / 2);
      expect(distance * TAN * aspect).toBeGreaterThan(COMMERCIAL_FIGURE.width / 2);
    },
  );

  it('화면이 세로로 길면, 방의 폭 대신 높이에 맞춰 다가가야 한다', () => {
    expect(resolveOverviewDistance(COMMERCIAL_ROOM_SPEC, 0.51, 1) * TAN).toBeCloseTo(2.95);
    expect(resolveOverviewDistance(COMMERCIAL_ROOM_SPEC, 1.81, 1) * TAN * 1.81).toBeCloseTo(3.875);
  });

  it('두 배로 확대하면, 거리가 절반이 되어야 한다', () => {
    expect(resolveOverviewDistance(COMMERCIAL_ROOM_SPEC, 1, 2)).toBeCloseTo(
      resolveOverviewDistance(COMMERCIAL_ROOM_SPEC, 1, 1) / 2,
    );
  });

  it('범위를 벗어나 옮기거나 확대하면, 한계에서 멈춰야 한다', () => {
    expect(clampPan(COMMERCIAL_PAN_LIMIT, 9, -9)).toEqual({ x: 2.3, z: -1.3 });
    expect(clampZoom(COMMERCIAL_ROOM_SPEC, 1, 100)).toBeGreaterThan(2.6);
    expect(clampZoom(COMMERCIAL_ROOM_SPEC, 1, 0)).toBe(0.72);
  });
});

describe('둘러보기', () => {
  const { maxYaw } = COMMERCIAL_CAMERA;

  it('한계 안에서 돌리면, 손가락이 움직인 만큼 그대로 따라가야 한다', () => {
    expect(resistYaw(0.3, maxYaw)).toBeCloseTo(0.3);
    expect(resistYaw(-0.3, maxYaw)).toBeCloseTo(-0.3);
  });

  it('한계를 넘겨 돌리면, 조금만 더 따라가고 손을 떼면 한계로 돌아와야 한다', () => {
    expect(resistYaw(3, maxYaw)).toBeGreaterThan(maxYaw);
    expect(resistYaw(3, maxYaw)).toBeLessThan(maxYaw + 0.09);
    expect(clampYaw(3, maxYaw)).toBe(maxYaw);
    expect(clampYaw(-3, maxYaw)).toBe(-maxYaw);
  });

  it('피규어처럼 한계가 다른 것을 돌리면, 방의 한계 대신 그 한계까지 돌아야 한다', () => {
    expect(clampYaw(3, 1.2)).toBe(1.2);
    expect(resistYaw(1, 1.2)).toBeCloseTo(1);
  });
});

/** 그 자리에서 앞으로 끝까지 걸어 나온 z입니다. */
const frontOf = (spec: RoomSpec, x: number) => keepInRoom(spec, { x, z: 99 }).z;

describe('resolveFollowTarget', () => {
  it.each(Object.values(ROOM_SPECS))(
    '세로 화면에서 $hall 입구를 걸을 때 발밑에 안내가 들어갈 여백이 있어야 한다',
    spec => {
      const { camera, walk } = spec;
      const aspect = 390 / 844;
      const distance = resolveOverviewDistance(spec, aspect, 1.7);
      const view = { aspect, distance, pitch: camera.pitch, yaw: 0 };
      for (const z of [
        walk.spawn.z - 0.5,
        walk.spawn.z,
        walk.spawn.z + 0.5,
        frontOf(spec, walk.spawn.x),
      ]) {
        const walker = { x: walk.spawn.x, z };
        const target = resolveFollowTarget(spec, walker, view);
        const pose = resolvePose({ ...view, target });
        const foot = projectPoint(pose, { aspect, fov: camera.fov }, [walker.x, 0, walker.z]);
        expect(foot.y).toBeLessThan(0.75);
      }
    },
  );

  const view = {
    aspect: 16 / 9,
    distance: resolveOverviewDistance(COMMERCIAL_ROOM_SPEC, 16 / 9, 1),
    pitch: COMMERCIAL_ROOM_SPEC.camera.pitch,
    yaw: 0,
  };

  it.each(Object.values(ROOM_SPECS))(
    '가로와 세로 모두 $hall 전시실을 최대한 당겨도 입구에 선 사람의 머리와 발이 보여야 한다',
    spec => {
      const { camera, walk } = spec;
      for (const aspect of [16 / 9, 9 / 19.5]) {
        const distance = resolveOverviewDistance(spec, aspect, clampZoom(spec, aspect, 100));
        expect(distance).toBeLessThan(3);
        for (const pitch of [0.04, camera.pitch, 1.15]) {
          const yaw = camera.maxYaw;
          const target = resolveFollowTarget(spec, walk.spawn, { aspect, distance, pitch, yaw });
          const pose = resolvePose({ distance, pitch, target, yaw });
          for (const y of [0, 1.16]) {
            const point = projectPoint(pose, { aspect, fov: camera.fov }, [
              walk.spawn.x,
              y,
              walk.spawn.z,
            ]);
            expect(point.y).toBeGreaterThan(0);
            expect(point.y).toBeLessThan(1);
          }
        }
      }
    },
  );

  it.each(Object.values(ROOM_SPECS))(
    '기본 배율에서 $hall 입구 양쪽 모서리를 비스듬히 내려다봐도 사람의 머리와 발이 보여야 한다',
    spec => {
      const { bounds, camera } = spec;
      const aspect = 16 / 9;
      const distance = resolveOverviewDistance(spec, aspect, 1);
      for (const side of [-1, 1]) {
        const x = side < 0 ? bounds.left + 0.24 : bounds.right - 0.24;
        const walker = { x, z: frontOf(spec, x) };
        const yaw = side * camera.maxYaw;
        for (const pitch of [0.7, 1.15]) {
          const target = resolveFollowTarget(spec, walker, { aspect, distance, pitch, yaw });
          const pose = resolvePose({ distance, pitch, target, yaw });
          for (const y of [0, 1.16]) {
            const point = projectPoint(pose, { aspect, fov: camera.fov }, [x, y, walker.z]);
            expect(point.y).toBeGreaterThan(0);
            expect(point.y).toBeLessThan(1);
          }
        }
      }
    },
  );

  it('방이 한눈에 보이는 화면에서는, 걷는 사람보다 조금만 따라가야 한다', () => {
    const { x } = resolveFollowTarget(COMMERCIAL_ROOM_SPEC, { x: -3, z: 0 }, view);

    expect(x).toBeLessThan(0);
    expect(x).toBeGreaterThan(-1);
  });

  it('칸막이 너머로 들어가면, 칸막이에 가리지 않게 카메라가 그쪽으로 가야 한다', () => {
    const { x } = resolveFollowTarget(COMMERCIAL_ROOM_SPEC, { x: 1.9, z: -1 }, view);

    expect(x).toBeGreaterThan(COMMERCIAL_ROOM_SPEC.walk.nook?.from ?? 0);
  });

  it.each(Object.values(ROOM_SPECS))(
    '세로로 든 폰에서 확대하고 돌려도, $hall 방의 걷는 사람이 화면 옆으로 나가지 않아야 한다',
    spec => {
      const { bounds, camera } = spec;
      const aspect = 9 / 19.5;

      [1, 1.6, clampZoom(spec, aspect, 100)].forEach(zoom =>
        [-camera.maxYaw, 0, camera.maxYaw].forEach(yaw =>
          [bounds.left + 0.24, 0, bounds.right - 0.24].forEach(x =>
            [bounds.back + 0.24, frontOf(spec, x)].forEach(z => {
              const distance = resolveOverviewDistance(spec, aspect, zoom);
              const target = resolveFollowTarget(
                spec,
                { x, z },
                { aspect, distance, pitch: camera.pitch, yaw },
              );
              const pose = resolvePose({
                distance,
                pitch: camera.pitch,
                target,
                yaw,
              });
              const screen = projectPoint(pose, { aspect, fov: camera.fov }, [x, 0.6, z]);

              expect(screen.x).toBeGreaterThan(0);
              expect(screen.x).toBeLessThan(1);
            }),
          ),
        ),
      );
    },
  );
});

describe('resolveNextIndex', () => {
  it('방에서 첫 작품의 이전을 고르면, 전체 시점으로 돌아가야 한다', () => {
    expect(resolveNextIndex(0, -1, { hungCount: 5, isArtworkOpen: false, itemCount: 5 })).toBe(-1);
  });

  it('감상 중에 첫 작품의 이전을 고르면, 그대로 있어야 한다', () => {
    expect(resolveNextIndex(0, -1, { hungCount: 5, isArtworkOpen: true, itemCount: 5 })).toBe(0);
  });

  it('자리보다 작품이 많으면, 방에서는 마지막 자리에서 멈추고 감상 중에는 계속 넘어가야 한다', () => {
    expect(resolveNextIndex(20, 1, { hungCount: 21, isArtworkOpen: false, itemCount: 30 })).toBe(
      20,
    );
    expect(resolveNextIndex(20, 1, { hungCount: 21, isArtworkOpen: true, itemCount: 30 })).toBe(21);
  });
});
