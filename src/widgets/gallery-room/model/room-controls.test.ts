import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FIGURE } from '@/entities/walker/model/figure-dimensions';
import { createWalker, stepWalker } from '@/entities/walker/model/walk';
import { WALK_CAMERA } from '@/entities/walker/model/walk-camera';
import {
  createRoomControls,
  type RoomControlsProps,
} from '@/widgets/gallery-room/model/room-controls';
import { buildArtData } from '@/widgets/gallery-room/model/room-frame-data';
import { hangWorks, resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import { projectPoint } from '@/widgets/gallery-room/model/room-view';
import {
  createRoomGround,
  ROOM_FIGURE_SCALE,
  ROOM_PACE,
} from '@/widgets/gallery-room/model/room-walk';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';

const WIDTH = 1200;
const HEIGHT = 700;
const { slots, works } = hangWorks(COMMERCIAL_ROOM_SPEC.slots, [
  {
    aspect: 1,
    description: '',
    fullSrc: '',
    id: 'first',
    period: '',
    slotId: COMMERCIAL_ROOM_SPEC.slots[0].id,
    thumbSrc: '',
    title: '',
    wallSrc: '',
  },
]);

let destroy = () => {};

/** 캔버스와 조작을 만들고, 카메라가 자리 잡도록 첫 프레임을 진행합니다. */
const setup = (
  overrides: Partial<RoomControlsProps> = {},
  height = HEIGHT,
  width = WIDTH,
  walker = { x: 0, z: 0 },
) => {
  const element = document.createElement('canvas');
  Object.defineProperties(element, {
    clientHeight: { value: height },
    clientWidth: { value: width },
  });
  element.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  element.setPointerCapture = vi.fn();
  const props: RoomControlsProps = {
    activeIndex: -1,
    bleed: 0,
    isFigureFocused: false,
    isPaused: false,
    lamps: { shelf: true, stand: true },
    onLeave: vi.fn(),
    onMove: vi.fn(),
    onSelect: vi.fn(),
    onSelectFigure: vi.fn(),
    onToggleLamp: vi.fn(),
    reducedMotion: false,
    slots,
    spec: COMMERCIAL_ROOM_SPEC,
    works,
    ...overrides,
  };
  const room = {
    effects: { appear: 0, artLight: 0, cut: 0, lamps: { shelf: 1, stand: 1 }, walker: 1 },
    hasSurface: vi.fn(() => false),
    lampLevel: 1,
    pickTargets: [],
  };
  const controls = createRoomControls({
    element,
    getProps: () => props,
    invalidate: vi.fn(),
    room,
    walker,
  });
  destroy = controls.destroy;
  controls.step(1 / 60, false);

  /** 같은 높이에 놓은 두 손가락의 간격만 바꿉니다. */
  const touch = (type: string, pointerId: number, clientX: number) =>
    element.dispatchEvent(
      new PointerEvent(type, {
        isPrimary: pointerId === 1,
        pointerId,
        clientX,
        clientY: 300,
        pointerType: 'touch',
      }),
    );

  return { controls, element, props, room, touch, walker };
};

/** 첫 작품이 화면에서 보이는 자리의 가운데입니다. */
const centerOf = (controls: ReturnType<typeof setup>['controls']) => {
  const rect = controls.measureFrame(0);
  if (!rect) throw new Error('첫 작품의 자리를 재지 못했습니다.');

  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
};

const fire = (element: HTMLElement, type: string, point: { clientX: number; clientY: number }) =>
  element.dispatchEvent(
    new PointerEvent(type, {
      isPrimary: true,
      ...point,
      bubbles: true,
      pointerId: 1,
      pointerType: 'mouse',
    }),
  );

describe('createRoomControls', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });
  afterEach(() => destroy());

  it('전시실 등 하나를 끄면 그 등만 서서히 어두워지고 다 꺼진 뒤에만 반사를 갱신할 수 있어야 한다', () => {
    const { controls, props, room } = setup();
    room.lampLevel = 0.8;
    props.lamps = { stand: false, shelf: true };
    for (let i = 0; i < 12; i++) expect(controls.step(1 / 60, false).isMoving).toBe(true);
    expect(room.effects.lamps.stand).toBeCloseTo(0.4);
    expect(room.effects.lamps.shelf).toBe(0.8);
    for (let i = 0; i < 11; i++) expect(controls.step(1 / 60, false).isMoving).toBe(true);
    expect(controls.step(1 / 60, false).isMoving).toBe(false);
    expect(room.effects.lamps.stand).toBe(0);

    props.reducedMotion = true;
    props.lamps = { stand: true, shelf: true };
    expect(controls.step(1 / 60, false).isMoving).toBe(false);
    expect(room.effects.lamps.stand).toBe(0.8);
  });

  it('전구와 광원은 밝기가 바뀌는 프레임에만 갱신하고 카메라만 움직일 때는 유지해야 한다', () => {
    const { controls, props } = setup();
    expect(controls.step(1 / 60, false, true).lampsChanged).toBe(false);
    props.lamps = { stand: false, shelf: true };
    for (let i = 0; i < 24; i++) expect(controls.step(1 / 60, false).lampsChanged).toBe(true);
    expect(controls.step(1 / 60, false).lampsChanged).toBe(false);
    props.reducedMotion = true;
    props.lamps = { stand: true, shelf: true };
    expect(controls.step(1 / 60, false).lampsChanged).toBe(true);
    expect(controls.step(1 / 60, false).lampsChanged).toBe(false);
  });

  it.each(Object.values(ROOM_SPECS))(
    '$hall에 들어서거나 안쪽으로 걸어가도 인물의 화면 높이와 내려다보는 각도가 로비와 비슷해야 한다',
    spec => {
      for (const [width, height, fraction] of [
        [1200, 700, 0.28],
        [390, 844, 0.22],
      ]) {
        const walker: { x: number; z: number } = { ...spec.walk.spawn };
        const { controls } = setup({ spec, reducedMotion: true }, height, width, walker);
        for (const z of [walker.z, 0, -1]) {
          walker.z = z;
          const { pose, fov } = controls.step(1 / 60, false, z <= 0);
          const lens = { fov, aspect: width / height };
          const feet = projectPoint(pose, lens, [walker.x, 0, z]);
          const head = projectPoint(pose, lens, [walker.x, 1.4 * ROOM_FIGURE_SCALE, z]);
          expect(Math.abs(feet.y - head.y - fraction)).toBeLessThan(0.03);
          expect(Math.asin(pose.back[1])).toBeCloseTo(WALK_CAMERA.pitch);
        }
        controls.destroy();
      }
    },
  );

  it('처음 걸으면 전경에서 더 가까이 다가가고, 멈췄다 다시 걸어도 거리가 유지돼야 한다', () => {
    const { controls } = setup();
    const initial = controls.step(1 / 60, false).pose.position[2];
    const first = controls.step(1 / 60, false, true).pose.position[2];
    for (let i = 0; i < 140; i++) controls.step(1 / 60, false);
    const close = controls.step(1 / 60, false).pose.position[2];
    expect(first).toBeLessThan(initial);
    expect(first).toBeGreaterThan(close);
    expect(controls.step(1 / 60, false, true).pose.position[2]).toBeCloseTo(close);
  });

  it.each(Object.values(ROOM_SPECS))(
    '세로 화면에서 $hall 입장 직후 오른쪽으로 달리면 첫 확대 중에도 얼굴이 잘리지 않도록 몸통 옆에 여백이 남아야 한다',
    spec => {
      const walker = createWalker({ ...spec.walk.spawn, heading: Math.PI }, 0);
      const { controls } = setup({ spec }, 844, 390, walker);
      const ground = createRoomGround(spec);
      const input = { isRunning: true, jump: false, move: { x: 1, z: 0 } };
      const torso = ((FIGURE.hip + FIGURE.shoulder) / 2) * ROOM_FIGURE_SCALE;
      let rightmost = 0;
      for (let frame = 0; frame < 120; frame++) {
        stepWalker(walker, input, 1 / 60, ground, ROOM_PACE);
        const { pose, fov } = controls.step(1 / 60, false, true);
        const { x } = projectPoint(pose, { aspect: 390 / 844, fov }, [walker.x, torso, walker.z]);
        rightmost = Math.max(rightmost, x);
      }
      // 390px 너비에서 달리는 캐릭터의 머리 반쪽과 코가 들어갈 여백입니다.
      expect(rightmost).toBeLessThan(0.75);
    },
  );

  it('걷기 전에 직접 고른 배율은 첫걸음과 작품 감상 뒤에도 유지돼야 한다', () => {
    const { controls, props } = setup({ reducedMotion: true });
    controls.lookWithKeys({ turn: 0, zoom: -1 }, 0.05);
    const chosen = controls.step(1 / 60, false).pose.position;
    expect(controls.step(1 / 60, false, true).pose.position).toEqual(chosen);
    props.activeIndex = 0;
    controls.step(1 / 60, false);
    props.activeIndex = -1;
    expect(controls.step(1 / 60, false).pose.position).toEqual(chosen);
  });

  it('막대 뒤까지 키운 캔버스에서도 작품이 보이는 화면의 같은 자리에 있어야 한다', () => {
    const bleed = 160;
    const plain = setup({ activeIndex: 0 }).controls.measureFrame(0);
    destroy();
    const widened = setup({ activeIndex: 0, bleed }, HEIGHT + 2 * bleed).controls.measureFrame(0);

    expect(plain).not.toBeNull();
    expect(widened?.left).toBeCloseTo(plain?.left ?? 0);
    expect(widened?.width).toBeCloseTo(plain?.width ?? 0);
    expect(widened?.height).toBeCloseTo(plain?.height ?? 0);
    expect((widened?.top ?? 0) - bleed).toBeCloseTo(plain?.top ?? 0);
  });

  it('키운 캔버스에서도 보이는 자리를 누르면 그 작품을 골라야 한다', () => {
    const bleed = 160;
    const { controls, element, props } = setup({ bleed }, HEIGHT + 2 * bleed);
    const point = centerOf(controls);
    fire(element, 'pointerdown', point);
    fire(element, 'pointerup', point);

    expect(props.onSelect).toHaveBeenCalledWith(0);
  });

  it('장식의 작품은 그려진 뒤에만 고를 수 있고 포인터를 움직여도 장식 배치를 다시 조회하지 않아야 한다', () => {
    const { controls, element, props, room } = setup({
      slots: [{ ...slots[0], surface: 'photo' }],
    });
    const point = centerOf(controls);
    fire(element, 'pointerdown', point);
    fire(element, 'pointerup', point);
    expect(props.onSelect).not.toHaveBeenCalled();

    room.hasSurface.mockReturnValue(true);
    controls.step(1 / 60, true);
    fire(element, 'pointerdown', point);
    fire(element, 'pointerup', point);
    expect(props.onSelect).toHaveBeenCalledWith(0);

    room.hasSurface.mockClear();
    fire(element, 'pointermove', point);
    fire(element, 'pointermove', { ...point, clientX: point.clientX + 1 });
    expect(room.hasSurface).not.toHaveBeenCalled();
  });

  it('보이는 작품을 누르면 그 작품을 골라야 한다', () => {
    const { controls, element, props } = setup();
    const point = centerOf(controls);

    fire(element, 'pointerdown', point);
    fire(element, 'pointerup', point);

    expect(props.onSelect).toHaveBeenCalledWith(0);
  });

  it('작품 위에서 끌면 둘러보기만 하고 작품을 고르지 않아야 한다', () => {
    const { controls, element, props } = setup();
    const point = centerOf(controls);
    const moved = { clientX: point.clientX + 80, clientY: point.clientY };

    fire(element, 'pointerdown', point);
    fire(element, 'pointermove', moved);
    fire(element, 'pointerup', moved);

    expect(props.onSelect).not.toHaveBeenCalled();
    expect(controls.step(1 / 60, false).isMoving).toBe(true);
  });

  it('세로로 끌어 고른 시점은 작품을 정면으로 보고 돌아와도 유지되어야 한다', () => {
    const { controls, element, props } = setup({ reducedMotion: true });
    const start = controls.step(1 / 60, false).pose;
    fire(element, 'pointerdown', { clientX: 400, clientY: 300 });
    fire(element, 'pointermove', { clientX: 400, clientY: 388 });
    fire(element, 'pointerup', { clientX: 400, clientY: 388 });
    const tilted = controls.step(1 / 60, false).pose;
    expect(tilted.back[1]).toBeGreaterThan(start.back[1]);
    expect(controls.getYaw()).toBe(0);
    expect(props.onSelect).not.toHaveBeenCalled();
    props.activeIndex = 0;
    expect(controls.step(1 / 60, false).pose.back[1]).toBeCloseTo(0);
    props.activeIndex = -1;
    expect(controls.step(1 / 60, false).pose).toEqual(tilted);
  });

  it('두 손가락을 벌리면 첫 움직임부터 다가가고 손을 떼어도 작품을 고르지 않아야 한다', () => {
    const { controls, props, touch } = setup({ reducedMotion: true });
    const before = controls.step(1 / 60, false).pose.position[2];
    touch('pointerdown', 1, 300);
    touch('pointerdown', 2, 400);
    touch('pointermove', 2, 500);
    touch('pointerup', 2, 500);
    touch('pointerup', 1, 300);
    expect(controls.step(1 / 60, false).pose.position[2]).toBeLessThan(before * 0.6);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('한 번의 핀치로 작품을 줄이면 정면에서 멈추고 새 핀치에서만 방으로 돌아가야 한다', () => {
    const { props, touch } = setup({ activeIndex: 0, reducedMotion: true });
    touch('pointerdown', 1, 300);
    touch('pointerdown', 2, 500);
    for (const x of [700, 550, 500, 480, 460]) touch('pointermove', 2, x);
    expect(props.onLeave).not.toHaveBeenCalled();
    touch('pointerup', 2, 460);
    touch('pointerdown', 2, 500);
    touch('pointermove', 2, 480);
    touch('pointermove', 2, 460);
    expect(props.onLeave).toHaveBeenCalledOnce();
  });

  it('축소 키를 누르고 있어도 정면에서 멈추고 다시 눌러야 방으로 돌아가야 한다', () => {
    const { props } = setup({ activeIndex: 0, reducedMotion: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', repeat: true }));
    expect(props.onLeave).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-' }));
    expect(props.onLeave).toHaveBeenCalledOnce();
  });

  it('세로 화면에서 맨 아래 필름을 확대하는 동안 소품을 걷어내는 경계가 필름 표면에 닿지 않아야 한다', () => {
    const photo = hangWorks(PHOTO_ROOM_SPEC.slots, [{ ...works[0].item, slotId: 'film3' }]);
    const { controls, element, room } = setup(
      { ...photo, spec: PHOTO_ROOM_SPEC, activeIndex: 0 },
      844,
      390,
    );
    const slot = photo.slots[0];
    const filmZ = buildArtData(slot, resolveFrame(slot, photo.items[0].aspect)).positions[2];
    const startZ = controls.step(1 / 60, true).pose.position[2];
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 }));
    let closestZ = startZ;
    for (let frame = 0; frame < 90; frame++) {
      const { pose } = controls.step(1 / 60, true);
      closestZ = Math.min(closestZ, pose.position[2]);
      expect(room.effects.cut).toBeLessThan(pose.position[2] - filmZ);
    }
    expect(closestZ).toBeLessThan(startZ);
  });

  it('액자 앞에서 확대했다가 줄이면 먼저 액자 전체가 보이고 그다음에 방으로 돌아가야 한다', () => {
    const { controls, element, props } = setup({ activeIndex: 0, reducedMotion: true });
    /** 휠을 굴린 뒤 화면에서 작품이 차지하는 폭을 잽니다. */
    const widthAfter = (deltaY: number, timeStamp: number) => {
      const event = new WheelEvent('wheel', { deltaY });
      Object.defineProperty(event, 'timeStamp', { value: timeStamp });
      element.dispatchEvent(event);
      controls.step(1 / 60, false);
      return controls.measureFrame(0)?.width ?? 0;
    };
    const start = widthAfter(0, 0);
    expect(widthAfter(-1200, 20)).toBeGreaterThan(start * 1.5);
    expect(widthAfter(1200, 400)).toBeCloseTo(start);
    widthAfter(100, 425);
    expect(props.onLeave).not.toHaveBeenCalled();
    widthAfter(100, 800);
    expect(props.onLeave).toHaveBeenCalledOnce();
  });

  it('액자를 보고 있을 때 키보드로 확대해도 방으로 돌아가면 원래의 구도를 유지해야 한다', () => {
    const { controls, props } = setup({ reducedMotion: true });
    const before = controls.step(1 / 60, false).pose;
    props.activeIndex = 0;
    controls.step(1 / 60, false);
    const width = controls.measureFrame(0)?.width ?? 0;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+', shiftKey: true }));
    controls.step(1 / 60, false);
    expect(controls.measureFrame(0)?.width).toBeGreaterThan(width);
    props.activeIndex = -1;
    expect(controls.step(1 / 60, false).pose).toEqual(before);
  });

  it('작품 앞에 서면 작품이 화면 가운데에 오고 방의 빛을 걷어 원래 색으로 보여야 한다', () => {
    const { controls, room } = setup({ activeIndex: 0, reducedMotion: true });

    const { clientX, clientY } = centerOf(controls);

    expect(clientX).toBeCloseTo(WIDTH / 2, 0);
    expect(clientY).toBeCloseTo(HEIGHT / 2, 0);
    expect(room.effects.artLight).toBe(0);
  });

  it('작품 앞에 서면 그림을 가리지 않게 캐릭터를 지우고, 물러나면 다시 보여야 한다', () => {
    const { controls, props, room } = setup({ activeIndex: 0, reducedMotion: true });
    expect(room.effects.walker).toBe(0);

    props.activeIndex = -1;
    controls.step(1 / 60, false);
    expect(room.effects.walker).toBe(1);
  });

  it('걸으면 카메라가 따라가고, 작품 앞에서는 따라가지 않아야 한다', () => {
    const { controls, props, walker } = setup({ reducedMotion: true });
    const before = controls.step(1 / 60, false).pose.position[0];
    walker.x = 2.5;
    expect(controls.step(1 / 60, false).pose.position[0]).toBeGreaterThan(before);

    props.activeIndex = 0;
    const [focused] = controls.step(1 / 60, false).pose.position;
    walker.x = -2.5;
    expect(controls.step(1 / 60, false).pose.position[0]).toBeCloseTo(focused);
  });

  it('조작이 없으면 결국 멈춰, 더 그리지 않아야 한다', () => {
    const { controls } = setup();
    let isMoving = true;

    for (let frame = 0; frame < 300; frame += 1) ({ isMoving } = controls.step(1 / 60, true));

    expect(isMoving).toBe(false);
  });

  it('걸리지 않은 작품의 자리는 재지 않아야 한다', () => {
    expect(setup().controls.measureFrame(5)).toBeNull();
  });
});
