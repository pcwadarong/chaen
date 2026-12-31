import { type AppBase, Entity, type Material, type Texture } from 'playcanvas';

import { bindLeafSway } from '@/entities/walker/model/playcanvas/leaf-sway';
import type { RoomLamp } from '@/entities/walker/model/playcanvas/room-lamps';
import { createSlide, type RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import { mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import { addRoomPlant } from '@/entities/walker/model/playcanvas/room-plant';
import { polar } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, createShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { DESKTOP } from '@/widgets/project-lab/model/lab-walk';
import { addLabDome } from '@/widgets/project-lab/model/playcanvas/lab-dome';
import { addLabFloor } from '@/widgets/project-lab/model/playcanvas/lab-floor';
import { addLabGlobe } from '@/widgets/project-lab/model/playcanvas/lab-globe';
import { addLabWalls, WALL_LIGHTS } from '@/widgets/project-lab/model/playcanvas/lab-interior';
import { addLabLibrary } from '@/widgets/project-lab/model/playcanvas/lab-library';
import { addFloorLight } from '@/widgets/project-lab/model/playcanvas/lab-light';
import { addLabOutlook } from '@/widgets/project-lab/model/playcanvas/lab-outlook';
import {
  addLabMount,
  addLabPlatform,
  addLabTube,
  LAB_PIVOT,
  PLATFORM_LIGHTS,
} from '@/widgets/project-lab/model/playcanvas/lab-telescope';

/** 스탠드, 벽등, 관측대 순서입니다. 광원, 전구, 터치 영역이 같은 좌표를 씁니다. */
export const LAB_LAMPS: readonly RoomLamp[] = [
  {
    at: [
      DESKTOP.x + 3.76 * DESKTOP.scale,
      DESKTOP.y + 2.53 * DESKTOP.scale,
      DESKTOP.z - 1.69 * DESKTOP.scale,
    ],
    center: [
      DESKTOP.x + 3.76 * DESKTOP.scale,
      DESKTOP.y + 1.58 * DESKTOP.scale,
      DESKTOP.z - 1.69 * DESKTOP.scale,
    ],
    half: [DESKTOP.scale, 1.4 * DESKTOP.scale, 0.6 * DESKTOP.scale],
  },
  ...WALL_LIGHTS.map((a): RoomLamp => ({ at: polar(5.61, a, 3.51), half: [0.28, 0.32, 0.28] })),
  ...PLATFORM_LIGHTS.map((at): RoomLamp => ({ at, half: [0.215, 0.235, 0.215] })),
];

/**
 * 방 껍질은 창으로 들어오는 햇빛을 가리지 않게 그림자를 끕니다.
 * 책장과 관측대를 나눠 시야 밖에 있는 부분은 그리지 않습니다.
 */
export const createLabRoom = (
  app: AppBase,
  material: Material,
  maps: Record<string, Texture>,
  night: boolean,
  light: Material,
) => {
  const root = new Entity('observatory', app);
  const wall = createShapeBatch(),
    fixed = createShapeBatch(),
    platform = createShapeBatch(),
    library = createShapeBatch(),
    glow = createShapeBatch(),
    tube = createShapeBatch();
  addLabFloor(app, root, maps.floor, maps.weave);
  addLabOutlook(app, root, maps.backdrop);
  addFloorLight(app, root, night);
  addLabWalls(wall, fixed);
  addLabDome(wall, glow);
  addLabPlatform(platform);
  addLabMount(platform);
  const movable = createShapeBatch();
  addLabLibrary(library, movable);
  const book = movable.build(app.graphicsDevice);
  const node = mountPart(app, root, 'shelf-book', book, material);
  // 곡면 책장에서 책등을 방의 중심 쪽으로 빼냅니다.
  const { x, z } = book.aabb.center;
  const travel = -0.24 / Math.hypot(x, z);
  const hit = book.aabb.clone();
  hit.halfExtents.addScalar(0.056);
  const props: RoomProp[] = [
    { name: 'shelfBook', bounds: hit, ...createSlide(node, [x * travel, 0, z * travel]) },
    addLabGlobe(app, root, library),
    ...bindLeafSway(
      material,
      [
        addRoomPlant(fixed, [-5.05, 0, 0.65], { scale: 1 }),
        addRoomPlant(library, polar(5.35, 106, 3.11), { shelfAngle: 106 }),
      ],
      true,
    ),
  ];
  addLabTube(tube);

  for (let bulb = 1; bulb < LAB_LAMPS.length; bulb++) {
    const wallLight = bulb <= WALL_LIGHTS.length;
    glow.add(wallLight ? ball(0.2, 12) : ball(0.17, 10), {
      at: LAB_LAMPS[bulb].at,
      bulb,
      color: wallLight ? '#fff0ac' : '#ffefa5',
    });
  }
  const device = app.graphicsDevice;
  mountPart(app, root, 'rotunda', wall.build(device), material, false);
  mountPart(app, root, 'furnishings', fixed.build(device), material);
  mountPart(app, root, 'platform', platform.build(device), material);
  mountPart(app, root, 'library', library.build(device), material);
  mountPart(app, root, 'lamps-and-sky', glow.build(device), light, false);
  const scope = mountPart(app, root, 'telescope', tube.build(device), material);
  scope.setLocalPosition(...LAB_PIVOT);
  /** 별지도가 오른쪽으로 향하면 경통도 오른쪽으로 움직입니다. 입력은 방위각과 고도 변화량(도)입니다. */
  const aim = (yaw: number, pitch: number) => scope.setLocalEulerAngles(30 - pitch, 231 - yaw, 0);
  aim(0, 0);
  return { root, aim, props };
};
