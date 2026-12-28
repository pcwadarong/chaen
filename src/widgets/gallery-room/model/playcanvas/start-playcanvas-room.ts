import { Mat4, Vec3 } from 'playcanvas';

import { createPlaycanvasRoom } from '@/widgets/gallery-room/model/playcanvas/create-playcanvas-room';
import { createRoomApp } from '@/widgets/gallery-room/model/playcanvas/create-room-app';
import { hangArtworks } from '@/widgets/gallery-room/model/playcanvas/hang-artworks';
import {
  createDrawnTexture,
  loadModel,
  loadTextures,
} from '@/widgets/gallery-room/model/playcanvas/load-room-files';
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
import { drawTabletScreen } from '@/widgets/gallery-room/model/room-textures';
import type { CameraPose } from '@/widgets/gallery-room/model/room-view';

type StartRoomParams = {
  canvas: HTMLCanvasElement;
  getProps: () => RoomControlsProps;
  /** 캔버스가 화면에 보이는지 묻습니다. 안 보이는 동안에는 계산도 그리기도 하지 않습니다. */
  isVisible: () => boolean;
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
  isVisible,
  onReady,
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
  let reflectedLamps = '';
  /** 다음 프레임을 그리게 합니다. */
  const invalidate = () => {
    isDirty = true;
  };
  const controls = createRoomControls({ element: canvas, getProps, invalidate, room });
  const artworks = hangArtworks({ device, onChange: invalidate, room, signal, works });

  /** 계산한 자리에 카메라를 둡니다. */
  const placeCamera = ({ back, position, right, up }: CameraPose) => {
    const matrix = new Mat4();
    matrix.data.set([...right, 0, ...up, 0, ...back, 0, ...position, 1]);
    room.camera.setPosition(new Vec3(...position));
    room.camera.setEulerAngles(matrix.getEulerAngles());
  };

  app.on('update', (delta: number) => {
    if (!isDirty || !isVisible()) return;

    artworks.focus(getProps().activeIndex);
    const { fov, isMoving, pose } = controls.step(delta, hasDecor);
    placeCamera(pose);
    if (room.camera.camera) room.camera.camera.fov = fov;
    room.paintLamps();
    isDirty = isMoving;
    // 켜고 끄는 동안에는 두고, 밝기가 멎으면 바닥에 비친 방을 새로 찍습니다.
    const lamps = Object.values(room.effects.lamps).join();
    if (!isMoving && lamps !== reflectedLamps) {
      reflectedLamps = lamps;
      room.captureReflection();
    }
    app.renderNextFrame = true;
  });
  app.once('postrender', onReady);
  // 잃었던 GPU 메모리를 되찾으면 엔진이 모델과 텍스처는 다시 올리지만, 찍어 둔 반사와 그림자는 비어 있습니다.
  device.on('devicerestored', () => {
    room.castShadows();
    room.captureReflection();
    invalidate();
  });
  const resizeObserver = new ResizeObserver(invalidate);
  resizeObserver.observe(canvas);
  signal.addEventListener(
    'abort',
    () => {
      resizeObserver.disconnect();
      controls.destroy();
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

    room.addDecor(decor, decorMaps, createDrawnTexture(device, drawTabletScreen, 320, 208));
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
