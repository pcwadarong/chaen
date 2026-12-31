import { Mat4, Vec3 } from 'playcanvas';

import { AVATAR_SCALE } from '@/entities/character/lib/avatar-motion';
import { createRoomAvatar } from '@/entities/character/lib/playcanvas/room-avatar';
import {
  createDrawnTexture,
  loadTextures,
} from '@/entities/scene/model/playcanvas/load-room-files';
import { followSceneQuality } from '@/entities/scene/model/scene-quality';
import { isSteppingOut } from '@/entities/walker/model/doorway';
import { createRoomApp } from '@/entities/walker/model/playcanvas/create-room-app';
import { type RoomProp, stepRoomProps } from '@/entities/walker/model/playcanvas/room-motion';
import { createWalker } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { loadModel } from '@/shared/lib/playcanvas/load-model';
import { createPlaycanvasRoom } from '@/widgets/gallery-room/model/playcanvas/create-playcanvas-room';
import { hangArtworks } from '@/widgets/gallery-room/model/playcanvas/hang-artworks';
import {
  placeProps,
  SHARED_PROPS_MODEL,
} from '@/widgets/gallery-room/model/playcanvas/place-props';
import {
  createRoomControls,
  type RoomControlsProps,
} from '@/widgets/gallery-room/model/room-controls';
import { resolveRoomMood } from '@/widgets/gallery-room/model/room-lights';
import type { RoomTime } from '@/widgets/gallery-room/model/room-spec';
import { drawTabletScreen, TABLET_SIZE } from '@/widgets/gallery-room/model/room-textures';
import type { CameraPose } from '@/widgets/gallery-room/model/room-view';
import { ROOM_FIGURE_SCALE, ROOM_PACE } from '@/widgets/gallery-room/model/room-walk';
import {
  createNearbyFinder,
  createRoomGround,
  createRoomWalkStep,
  type NearbySubject,
} from '@/widgets/gallery-room/model/room-walk';

type StartRoomParams = {
  canvas: HTMLCanvasElement;
  /** `onExit`은 문간으로 걸어 나가면 부릅니다. */
  getProps: () => RoomControlsProps & { onExit: () => void };
  input: WalkInputSource;
  /** 캔버스가 화면에 보이는지 묻습니다. 안 보이는 동안에는 계산도 그리기도 하지 않습니다. */
  isVisible: () => boolean;
  /** 바로 볼 수 있는 그림이나 피규어가 바뀌면 부릅니다. 멀어지면 null입니다. */
  onNearby: (subject: NearbySubject) => void;
  /** 방을 처음 그리고 나서, 장식에 화분이 더 있으면 그린 뒤 한 번 더 알립니다. */
  onPlants: (plants: readonly RoomProp[]) => void;
  /** 방의 첫 프레임을 그린 뒤 부릅니다. */
  onReady: () => void;
  /** 떠나면 받기를 멈추고 앱을 지우는 신호입니다. */
  signal: AbortSignal;
  /** 그릴 때입니다. */
  time: RoomTime;
};

/** 떠난 뒤에 늦게 도착한 일을 멈춥니다. */
const throwIfAborted = (signal: AbortSignal) => {
  if (signal.aborted) throw signal.reason;
};

/**
 * 방을 PlayCanvas로 그리기 시작합니다. 방이 먼저 나타나고, 작품과 장식이 차례로 뒤따릅니다.
 *
 * @returns 방을 다시 그리는 함수와 액자의 화면 자리를 재는 함수입니다.
 * @throws 그래픽 장치를 못 만들거나 방의 파일을 못 받으면 오류를 냅니다. 떠나서 멈춘 경우에는 `signal.reason`입니다.
 */
export const startPlaycanvasRoom = async ({
  canvas,
  getProps,
  input,
  isVisible,
  onNearby,
  onReady,
  onPlants,
  signal,
  time,
}: StartRoomParams) => {
  const { spec, works } = getProps();
  const { decor: decorSpec, maps: mapSpecs, model } = spec.assets;
  const app = await createRoomApp(canvas, signal);
  const device = app.graphicsDevice;

  const [source, sharedProps, { backdrop, ...maps }] = await Promise.all([
    loadModel(app, model, signal),
    loadModel(app, SHARED_PROPS_MODEL, signal),
    loadTextures(
      device,
      {
        ...mapSpecs,
        ...(spec.backdrop ? { backdrop: { color: true, path: spec.backdrop.maps[time] } } : {}),
      },
      signal,
    ),
  ]);
  throwIfAborted(signal);

  placeProps(app, source, sharedProps, spec.props);
  sharedProps.destroy();
  const room = createPlaycanvasRoom({
    app,
    aspects: Object.fromEntries(works.map(({ item, slot }) => [slot.id, item.aspect])),
    backdrop,
    maps,
    mood: resolveRoomMood(time, spec.lighting.moods),
    source,
    spec,
    time,
  });

  let hasDecor = false;
  let isDirty = true;
  /** 마지막으로 바닥에 찍은 방의 등이 얼마나 밝았는지입니다. */
  const reflectedLamps = { ...room.effects.lamps };
  /** 다음 프레임을 그리게 합니다. */
  const invalidate = () => {
    isDirty = true;
  };
  const walker = createWalker({ ...spec.walk.spawn, heading: Math.PI }, 0);
  const ground = createRoomGround(spec);
  const findNearby = createNearbyFinder(
    spec,
    works.map(({ slot }) => slot),
  );
  let nearby: NearbySubject = null;
  let hasLeft = false;
  const stepWalk = createRoomWalkStep(walker, ground);
  const stopKeys = input.listen(() => getProps().isPaused || controls.isFocused());
  const controls = createRoomControls({ element: canvas, getProps, invalidate, room, walker });
  const artworks = hangArtworks({ device, onChange: invalidate, room, signal, works });

  /** 계산한 자리에 카메라를 둡니다. */
  const placeCamera = ({ back, position, right, up }: CameraPose) => {
    const matrix = new Mat4();
    matrix.data.set([...right, 0, ...up, 0, ...back, 0, ...position, 1]);
    room.camera.setPosition(new Vec3(...position));
    room.camera.setEulerAngles(matrix.getEulerAngles());
  };

  const avatar = createRoomAvatar({
    ...room.avatar,
    pace: ROOM_PACE,
    scale: AVATAR_SCALE * ROOM_FIGURE_SCALE,
    app,
    camera: room.camera,
    canvas,
    invalidate,
    signal,
    walker,
  });
  app.on('update', (delta: number) => {
    if (!isVisible()) return;
    const { isPaused, portrait, reducedMotion } = getProps();
    if (avatar.preview(portrait, reducedMotion)) {
      room.setFeet(walker, avatar.visible, true);
      return;
    }

    const isStill = isPaused || controls.isFocused();
    const stick = input.readMove();
    const jump = input.takeJump() && !isStill;
    const isWalking = !isStill && (stick.x !== 0 || stick.y !== 0);
    const look = input.readLook();
    if (!isStill && (look.turn !== 0 || look.zoom !== 0))
      controls.lookWithKeys(look, Math.min(delta, 0.05));
    if (stepRoomProps(room.plants, Math.min(delta, 0.05), getProps().reducedMotion))
      app.renderNextFrame = true;
    const walked = stepWalk(delta, controls.getYaw(), isWalking ? stick : null, jump);
    if (!isDirty && !walked) return;

    if (!hasLeft && isSteppingOut(spec.walk.doorway, walker, isWalking)) {
      hasLeft = true;
      getProps().onExit();
    }
    artworks.focus(getProps().activeIndex);
    const { fov, isMoving, lampsChanged, pose } = controls.step(delta, hasDecor, isWalking);
    placeCamera(pose);
    avatar.pose(delta, reducedMotion, room.effects.walker > 0.01);
    room.setFeet(walker, avatar.visible);
    const nextNearby = findNearby(walker, nearby, hasDecor);
    if (nextNearby !== nearby) {
      nearby = nextNearby;
      onNearby(nearby);
    }
    if (room.camera.camera) room.camera.camera.fov = fov;
    if (lampsChanged) room.paintLamps();
    isDirty = isMoving;
    // 켜고 끄는 동안에는 두고, 밝기가 멎으면 바닥에 비친 방을 새로 찍습니다.
    const { lamps } = room.effects;
    if (
      !isMoving &&
      (lamps.stand !== reflectedLamps.stand || lamps.shelf !== reflectedLamps.shelf)
    ) {
      Object.assign(reflectedLamps, lamps);
      room.captureReflection();
    }
    app.renderNextFrame = true;
  });
  let ready = false;
  app.once('postrender', () => {
    ready = true;
    onPlants([...room.plants]);
    onReady();
  });
  // 잃었던 GPU 메모리를 되찾으면 엔진이 모델과 텍스처는 다시 올리지만, 찍어 둔 반사와 그림자는 비어 있습니다.
  device.on('devicerestored', () => {
    room.castShadows();
    room.captureReflection();
    invalidate();
  });
  followSceneQuality(app, canvas, signal, invalidate);
  signal.addEventListener(
    'abort',
    () => {
      controls.destroy();
      stopKeys();
    },
    { once: true },
  );

  /** 방과 작품이 다 보인 뒤에 장식을 받습니다. 받지 못해도 방은 그대로입니다. */
  const addDecor = async () => {
    await artworks.hung;
    if (signal.aborted) return;
    room.captureReflection();
    invalidate();
    if (!decorSpec) return;

    const [decor, decorMaps] = await Promise.all([
      loadModel(app, decorSpec.model, signal),
      loadTextures(device, decorSpec.maps, signal),
    ]);
    if (signal.aborted) return;

    const previousPlantCount = room.plants.length;
    room.addDecor(
      decor,
      { ...maps, ...decorMaps },
      decorSpec.screen
        ? createDrawnTexture(device, drawTabletScreen, TABLET_SIZE.width, TABLET_SIZE.height)
        : undefined,
    );
    if (ready && room.plants.length !== previousPlantCount)
      app.once('postrender', () => onPlants([...room.plants]));
    hasDecor = true;
    room.captureReflection();
    invalidate();
  };
  addDecor().catch(() => undefined);

  room.captureReflection();
  // 셰이더를 백그라운드에서 만들어, 첫 프레임에서 화면이 멈추지 않게 합니다.
  void app.precompile();
  app.start();

  return { invalidate, measureFrame: controls.measureFrame };
};
