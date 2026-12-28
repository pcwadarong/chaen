import {
  ADDRESS_CLAMP_TO_EDGE,
  type AppBase,
  Color,
  Entity,
  FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR,
  GAMMA_NONE,
  PIXELFORMAT_RGBA8,
  RenderTarget,
  Texture,
  Vec3,
} from 'playcanvas';

import type { Point } from '@/widgets/gallery-room/model/room-view';

const REFLECTION_SIZE = 256;

/**
 * 큐브의 여섯 면을 찍는 카메라의 방향과 위쪽입니다. 면의 순서와 위쪽은 WebGL 큐브 텍스처가 읽는 규칙이라,
 * 이대로 찍으면 방의 방향으로 바로 읽습니다.
 */
const CUBE_FACES: readonly (readonly [forward: Point, up: Point])[] = [
  [
    [1, 0, 0],
    [0, -1, 0],
  ],
  [
    [-1, 0, 0],
    [0, -1, 0],
  ],
  [
    [0, 1, 0],
    [0, 0, 1],
  ],
  [
    [0, -1, 0],
    [0, 0, -1],
  ],
  [
    [0, 0, 1],
    [0, -1, 0],
  ],
  [
    [0, 0, -1],
    [0, -1, 0],
  ],
];

type RoomReflectionParams = {
  app: AppBase;
  background: Color;
  /** 비칠 것이 있는 층입니다. 찍고 있는 텍스처를 읽는 재질은 이 층에 넣지 않습니다. */
  layer: number;
  /** 방을 찍는 자리입니다. */
  origin: Point;
};

/**
 * 바닥과 윤기에 비칠 방을 여섯 방향으로 찍는 카메라를 둡니다. 찍어 달라고 할 때만 한 번 찍습니다.
 *
 * @returns 찍은 방을 담는 큐브 텍스처와, 다음 프레임에 찍게 하는 함수입니다.
 */
export const createRoomReflection = ({ app, background, layer, origin }: RoomReflectionParams) => {
  const cube = new Texture(app.graphicsDevice, {
    addressU: ADDRESS_CLAMP_TO_EDGE,
    addressV: ADDRESS_CLAMP_TO_EDGE,
    cubemap: true,
    format: PIXELFORMAT_RGBA8,
    height: REFLECTION_SIZE,
    magFilter: FILTER_LINEAR,
    minFilter: FILTER_LINEAR_MIPMAP_LINEAR,
    mipmaps: true,
    name: 'room-reflection',
    width: REFLECTION_SIZE,
  });
  const [x, y, z] = origin;
  const clearColor = new Color().copy(background).linear();
  const cameras = CUBE_FACES.map(([forward, up], face) => {
    const entity = new Entity(`reflection_${face}`, app);
    entity.addComponent('camera', {
      aspectRatio: 1,
      aspectRatioMode: 1,
      clearColor,
      farClip: 40,
      fov: 90,
      // 바닥에 비칠 방은 빛의 양 그대로 담습니다.
      gammaCorrection: GAMMA_NONE,
      layers: [layer],
      nearClip: 0.1,
      priority: -1,
      renderTarget: new RenderTarget({ colorBuffer: cube, depth: true, face }),
    });
    app.root.addChild(entity);
    entity.setPosition(x, y, z);
    entity.lookAt(new Vec3(x + forward[0], y + forward[1], z + forward[2]), new Vec3(...up));
    entity.enabled = false;

    return entity;
  });
  app.on('postrender', () =>
    cameras.forEach(entity => {
      entity.enabled = false;
    }),
  );

  return {
    capture: () =>
      cameras.forEach(entity => {
        entity.enabled = true;
      }),
    cube,
  };
};
