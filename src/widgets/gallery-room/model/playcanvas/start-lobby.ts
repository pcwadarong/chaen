import { BoundingBox, type CameraComponent, Ray, Vec3 } from 'playcanvas';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import type { DrawTexture } from '@/shared/lib/three/use-canvas-texture';
import {
  clampLobbyYaw,
  type LobbyDoorAccess,
  type LobbySpec,
  type LobbyTarget,
  resolveLobbyCamera,
} from '@/widgets/gallery-room/model/lobby';
import { createLobby } from '@/widgets/gallery-room/model/playcanvas/create-lobby';
import { createRoomApp } from '@/widgets/gallery-room/model/playcanvas/create-room-app';
import {
  createDrawnTexture,
  loadModel,
  loadTextures,
} from '@/widgets/gallery-room/model/playcanvas/load-room-files';
import { resolveRoomMood } from '@/widgets/gallery-room/model/room-lights';
import type { RoomTime } from '@/widgets/gallery-room/model/room-spec';
import { stepSpring } from '@/widgets/gallery-room/model/spring';

/** 끌어서 고개를 돌리는 세기(라디안/픽셀)입니다. */
const YAW_PER_PIXEL = 0.0016;
/** 이보다 멀리 끌면 누른 것으로 보지 않습니다. */
const TAP_DISTANCE = 6;
const TURN_RATE = 9;
const SETTLED_YAW = 0.0002;
/** 이름판 글자를 그리는 캔버스의 높이입니다. */
const LABEL_PIXELS = 96;
const LABEL_FONT = 'Georgia, "Times New Roman", serif';

export type LobbyProps = {
  /** 관마다 방문자에게 문이 어떤지입니다. */
  accessOf: (hallId: GalleryHallId) => LobbyDoorAccess;
  /** 막대 뒤로 위와 아래에 각각 더 그린 높이입니다. */
  bleed: number;
  /** 키보드로 고른 것의 번호입니다. 고르지 않았으면 -1입니다. */
  focusedIndex: number;
  /** 문 위 이름판에 쓸 관 이름입니다. */
  nameOf: (hallId: GalleryHallId) => string;
  onActivate: (index: number) => void;
  reducedMotion: boolean;
  spec: LobbySpec;
  targets: readonly LobbyTarget[];
};

type StartLobbyParams = {
  canvas: HTMLCanvasElement;
  getProps: () => LobbyProps;
  isVisible: () => boolean;
  /** 로비의 첫 프레임을 그린 뒤 부릅니다. */
  onReady: () => void;
  signal: AbortSignal;
  time: RoomTime;
};

/** 이름판의 글자를 그립니다. 바탕은 모델의 이름판과 같은 색으로 채웁니다. */
const drawLabel =
  (text: string, color: string): DrawTexture =>
  (context, width, height) => {
    context.fillStyle = '#f7e6c8';
    context.fillRect(0, 0, width, height);
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.letterSpacing = '4px';
    context.font = `700 ${height * 0.66}px ${LABEL_FONT}`;
    context.fillText(text.toUpperCase(), width / 2, height * 0.54, width * 0.94);
  };

/**
 * 로비를 PlayCanvas로 그리기 시작합니다. 움직이는 것이 있을 때만 그립니다.
 *
 * @returns 로비를 다시 그리게 하는 함수입니다.
 * @throws 그래픽 장치를 못 만들거나 파일을 못 받으면 오류를 냅니다. 떠나서 멈춘 경우에는 `signal.reason`입니다.
 */
export const startLobby = async ({
  canvas,
  getProps,
  isVisible,
  onReady,
  signal,
  time,
}: StartLobbyParams) => {
  const { accessOf, nameOf, spec } = getProps();
  const app = await createRoomApp(canvas, signal);
  const device = app.graphicsDevice;
  const { grain, tile, weave } = spec.assets.maps;
  const [source, { backdrop, ...maps }] = await Promise.all([
    loadModel(app, spec.assets.model, signal),
    loadTextures(
      device,
      { backdrop: { color: true, path: spec.backdrop.maps[time] }, grain, tile, weave },
      signal,
    ),
  ]);
  if (signal.aborted) throw signal.reason;

  const lobby = createLobby({
    accessOf,
    app,
    backdrop,
    labels: spec.doors.map(({ hallId }) =>
      createDrawnTexture(
        device,
        drawLabel(nameOf(hallId), spec.label.color),
        Math.round((LABEL_PIXELS * spec.label.width) / spec.label.height),
        LABEL_PIXELS,
      ),
    ),
    maps: { grain: maps.grain, tile: maps.tile, weave: maps.weave },
    mood: resolveRoomMood(time, spec.lighting.moods),
    source,
    spec,
    time,
  });
  const camera = lobby.camera.camera as CameraComponent;
  const yaw = { value: 0, velocity: 0 };
  let goalYaw = 0;
  let hoveredIndex = -1;
  let isDirty = true;
  /** 마지막으로 그린, 키보드로 고른 것입니다. */
  let shownFocus = -1;
  let drag: {
    /** 한 번이라도 누른 자리에서 벗어났는지입니다. 제자리로 돌아와 놓아도 누른 것이 아닙니다. */
    hasMoved: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    yaw: number;
  } | null = null;
  let isTap = false;

  /** 다음 프레임을 그리게 합니다. */
  const invalidate = () => {
    isDirty = true;
  };

  /** 막대에 가리지 않는 화면의 비율입니다. */
  const measureScreen = () => {
    const { clientHeight, clientWidth } = canvas;
    const visibleHeight = Math.max(clientHeight - 2 * getProps().bleed, 1);

    return { aspect: clientWidth / visibleHeight, stretch: clientHeight / visibleHeight };
  };

  app.on('update', (delta: number) => {
    if (!isDirty || !isVisible()) return;

    const { focusedIndex, reducedMotion, targets } = getProps();
    const { aspect, stretch } = measureScreen();
    if (reducedMotion) {
      yaw.value = goalYaw;
      yaw.velocity = 0;
    } else stepSpring(yaw, goalYaw, TURN_RATE, Math.min(delta, 0.1));
    const { fov, position, target } = resolveLobbyCamera(spec.camera, aspect, yaw.value);
    lobby.camera.setPosition(...position);
    lobby.camera.lookAt(...target);
    camera.fov = widenFov(fov, stretch);
    // 멈춰 있는 마우스보다 방금 키보드로 고른 것이 먼저입니다. 아니면 테두리와 Enter로 열리는 문이 어긋납니다.
    if (focusedIndex !== shownFocus) {
      shownFocus = focusedIndex;
      if (focusedIndex >= 0) hoveredIndex = -1;
    }
    const focused = targets[hoveredIndex >= 0 ? hoveredIndex : focusedIndex];
    lobby.setFocus(!focused ? null : focused.kind === 'booth' ? 'booth' : focused.door.hallId);
    isDirty = Math.abs(yaw.value - goalYaw) > SETTLED_YAW || Math.abs(yaw.velocity) > SETTLED_YAW;
    app.renderNextFrame = true;
  });

  /** 화면의 한 점 아래에 있는 것의 번호를 찾습니다. 없으면 -1입니다. */
  const pick = ({ clientX, clientY }: MouseEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    const [x, y] = [clientX - left, clientY - top];
    const from = camera.screenToWorld(x, y, camera.nearClip);
    const ray = new Ray(from, camera.screenToWorld(x, y, camera.farClip).sub(from).normalize());

    return getProps().targets.findIndex(target => {
      const { max, min } = target.kind === 'booth' ? spec.booth.pick : target.door.pick;
      const box = new BoundingBox();
      box.setMinMax(new Vec3(...min), new Vec3(...max));

      return box.intersectsRay(ray);
    });
  };

  /** 마우스가 가리키는 것을 바꿉니다. */
  const hover = (index: number) => {
    if (index === hoveredIndex) return;
    hoveredIndex = index;
    canvas.style.cursor = index >= 0 ? 'pointer' : '';
    invalidate();
  };

  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    handle: (event: HTMLElementEventMap[K]) => void,
  ) => canvas.addEventListener(type, handle, { signal });
  listen('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {
      hasMoved: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      yaw: goalYaw,
    };
  });
  listen('pointermove', event => {
    if (!drag) {
      if (event.pointerType === 'mouse') hover(pick(event));
      return;
    }
    if (event.pointerId !== drag.pointerId) return;
    drag.hasMoved ||=
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > TAP_DISTANCE;
    goalYaw = clampLobbyYaw(
      spec.camera,
      measureScreen().aspect,
      drag.yaw + (event.clientX - drag.startX) * YAW_PER_PIXEL,
    );
    invalidate();
  });
  listen('pointerup', event => {
    if (event.pointerId !== drag?.pointerId) return;
    isTap = !drag.hasMoved;
    drag = null;
  });
  // 손을 뗄 때 창을 열면, 터치에서는 뒤따라오는 click이 창의 바탕에 떨어져 바로 닫힙니다.
  listen('click', event => {
    const index = isTap ? pick(event) : -1;
    if (index >= 0) getProps().onActivate(index);
  });
  listen('pointercancel', () => {
    drag = null;
  });
  listen('pointerleave', () => hover(-1));

  app.once('postrender', onReady);
  // 잃었던 GPU 메모리를 되찾으면 찍어 둔 반사와 그림자는 비어 있습니다.
  device.on('devicerestored', () => {
    lobby.castShadows();
    lobby.captureReflection();
    invalidate();
  });
  const resizeObserver = new ResizeObserver(invalidate);
  resizeObserver.observe(canvas);
  signal.addEventListener('abort', () => resizeObserver.disconnect(), { once: true });

  lobby.captureReflection();
  void app.precompile();
  app.start();

  return { invalidate };
};
