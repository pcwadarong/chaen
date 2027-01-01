/* @vitest-environment node */
import { expect, it } from 'vitest';

import { isSteppingOut } from '@/entities/walker/model/doorway';
import { DESK_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { createWalker, stepWalker } from '@/entities/walker/model/walk';
import {
  callLight,
  DOCUMENT_DRAWER,
  nearbyStation,
  NOTE_SHEET,
  notePlace,
  OFFICE_DOORWAY,
  OFFICE_ENTRY,
  OFFICE_GROUND,
  OFFICE_PACE,
  OFFICE_PROPS,
  officeView,
  PRINTER_CALL,
  printerFrame,
  stepDrawer,
  stepLift,
} from '@/widgets/office/model/office';

/** 쪽지의 위아래 끝과 폭이 화면의 어디쯤인지 0에서 1로 잽니다. */
const noteFrame = (aspect: number) => {
  const { distance, drop } = notePlace(aspect, 33);
  const visible = 2 * Math.tan((33 * Math.PI) / 360) * distance;
  const [width, height] = NOTE_SHEET.map(side => (side * OFFICE_PROPS.printer.scale) / visible);
  const middle = 0.5 + drop / visible;

  return { bottom: middle + height / 2, top: middle - height / 2, wide: width / aspect };
};

it('사무실에 들어오면 문간 밖에 서고, 앞으로 걸어 문간에 들어서면 나가야 한다', () => {
  const walker = createWalker(OFFICE_ENTRY, 0);
  expect(walker.z + OFFICE_GROUND.radius).toBeLessThan(OFFICE_DOORWAY.from);
  expect(isSteppingOut(OFFICE_DOORWAY, walker, false)).toBe(false);
  for (let frame = 0; frame < 60; frame++) {
    stepWalker(
      walker,
      { isRunning: false, jump: false, move: { x: 0, z: 1 } },
      1 / 60,
      OFFICE_GROUND,
      OFFICE_PACE,
    );
    if (isSteppingOut(OFFICE_DOORWAY, walker, true)) break;
  }
  expect(isSteppingOut(OFFICE_DOORWAY, walker, true)).toBe(true);
  expect(walker.z).toBeGreaterThan(OFFICE_DOORWAY.from);
  expect(walker.z + OFFICE_GROUND.radius).toBeLessThan(OFFICE_DOORWAY.to);
  expect(isSteppingOut(OFFICE_DOORWAY, walker, false)).toBe(false);
});

it.each([390 / 844, 16 / 9])(
  '기본 구도에서 화면 비율이 %f이면 나가는 문간이 보여야 한다',
  aspect => {
    const view = officeView(
      OFFICE_ENTRY,
      aspect,
      { yaw: 0, pitch: (11 * Math.PI) / 180, zoom: 1 },
      0,
    );
    const nearEdge = OFFICE_DOORWAY.from + 0.4;
    const elevation = Math.atan2(view.y, view.z - nearEdge);
    expect(elevation - view.pitch).toBeLessThan((view.fov * Math.PI) / 360);
  },
);

it('책상과 게임기 탁자를 향해 걸으면 앞에서 멈추고 할 일이 있는 책상과 프린터에서만 버튼이 나타나야 한다', () => {
  for (const [x, z, id] of [
    [0, 0.62, 'resume'],
    [-2.55, 0.8, null],
    [2.42, -1, 'printer'],
  ] as const) {
    const at = OFFICE_GROUND.pushOut({ x, z }, OFFICE_GROUND.radius, 0);
    expect(at.z).toBeGreaterThan(z);
    expect(nearbyStation(at)).toBe(id);
  }
  expect(nearbyStation({ x: 0, z: 2.25 })).toBeNull();
});

it('서랍장 앞에서는 서 있는 쪽에 따라 프린터와 문서가 든 칸 중 하나만 골라야 한다', () => {
  const at = (x: number) => OFFICE_GROUND.pushOut({ x, z: -1 }, OFFICE_GROUND.radius, 0);
  expect(nearbyStation(at(DOCUMENT_DRAWER.x))).toBe('documents');
  expect(nearbyStation(at(OFFICE_PROPS.printer.at(0, 0, 0)[0]))).toBe('printer');
});

it('서랍은 부드럽게 나오다가 제자리에서 멈추고, 동작 줄이기에서는 바로 자리를 잡아야 한다', () => {
  const { ajar, open } = DOCUMENT_DRAWER;
  let offset = stepDrawer(0, ajar, 1 / 60, false);
  expect(offset).toBeGreaterThan(0);
  expect(offset).toBeLessThan(ajar);
  for (let i = 0; i < 90; i++) offset = stepDrawer(offset, ajar, 1 / 60, false);
  expect(offset).toBe(ajar);
  expect(stepDrawer(offset, open, 1 / 60, true)).toBe(open);
});

it('출력이 끝나면 용지가 그대로 남아야 한다', () => {
  expect(printerFrame('ready', 5000, false)).toMatchObject({
    progress: 1,
    led: 'green',
  });
  expect(printerFrame('printing', 0, true).progress).toBe(1);
});

it('양쪽 벽에 붙어 회전하거나 멀어져도 카메라가 벽을 넘어가면 안 된다', () => {
  for (const x of [-3.24, 3.43])
    for (const aspect of [0.46, 1.55, 2.4])
      for (const zoom of [0.87, 1, 2.88]) {
        const view = officeView(
          { x, z: 1 },
          aspect,
          { yaw: Math.sign(x) * 0.42, pitch: 0.21, zoom },
          0,
        );
        expect(Math.abs(view.x)).toBeLessThan(4.7);
      }
});

it('책상에 바짝 붙어 확대해도 바인더 뒤쪽 가장자리가 화면 상단 안에 남아야 한다', () => {
  const view = officeView(
    { x: 0, z: 0.89 },
    1.55,
    { yaw: 0, pitch: (11 * Math.PI) / 180, zoom: 2.88 },
    0,
  );
  const [, y, z] = OFFICE_PROPS.resume.at(0, 0.39, -0.466);
  const elevation = Math.atan2(view.y - y, view.z - z);
  expect(view.pitch - elevation).toBeLessThan((view.fov * Math.PI) / 360);
});

it('프린터는 종이가 나오는 동안만 다음 갱신을 기다려야 한다', () => {
  expect(printerFrame('idle', 0, false).active).toBe(false);
  expect(printerFrame('printing', 200, false).active).toBe(true);
  expect(printerFrame('printing', 1800, false).active).toBe(false);
  expect(printerFrame('printing', 0, true).active).toBe(false);
});

it('처음 들어오면 프린터의 불은 세 번 켜지고 마지막에는 켜진 채로 남아야 한다', () => {
  const lights = Array.from({ length: 300 }, (_, i) => callLight(i * 10));
  const turnedOn = lights.filter((led, i) => led === 'green' && lights[i - 1] === 'off');
  expect(lights[0]).toBe('off');
  expect(turnedOn).toHaveLength(3);
  expect(callLight(PRINTER_CALL.end)).toBe('green');
});

it.each([390 / 844, 16 / 10])(
  '화면 비율이 %f이면 들어 올린 A4 쪽지가 위쪽 메뉴를 비켜 화면 안에 다 들어와야 한다',
  aspect => {
    const { top, bottom, wide } = noteFrame(aspect);
    expect(top).toBeGreaterThanOrEqual(0.1);
    expect(bottom).toBeLessThan(0.97);
    expect(wide).toBeLessThan(0.95);
  },
);

it('눕힌 휴대폰에서는 글이 커지도록 쪽지의 빈 아래쪽만 화면 밖에 둬야 한다', () => {
  const { top, bottom } = noteFrame(844 / 390);
  expect(top).toBeGreaterThan(0);
  expect(bottom).toBeGreaterThan(1);
  expect((1 - top) / (bottom - top)).toBeGreaterThan(0.76);
});

it.each([390 / 844, 844 / 390, 16 / 10])(
  '화면 비율이 %f여도 들어 올린 쪽지는 카메라와 프린터 사이에 있어야 한다',
  aspect => {
    const close = officeView(
      OFFICE_ENTRY,
      aspect,
      { yaw: 0, pitch: (11 * Math.PI) / 180, zoom: 1 },
      1,
    );
    const [x, , z] = OFFICE_PROPS.printer.at(0, 0, 0.31);
    expect(notePlace(aspect, 33).distance).toBeLessThan(Math.hypot(close.x - x, close.z - z) - 0.2);
  },
);

it('쪽지는 다 나온 뒤 끝까지 올라왔다가 물러나면 내려가고, 동작 줄이기에서는 바로 자리를 잡아야 한다', () => {
  let lift = 0;
  for (let i = 0; i < 60; i++) lift = stepLift(lift, true, 1 / 60, false);
  expect(lift).toBe(1);
  expect(stepLift(lift, false, 1 / 60, false)).toBeLessThan(1);
  for (let i = 0; i < 60; i++) lift = stepLift(lift, false, 1 / 60, false);
  expect(lift).toBe(0);
  expect(stepLift(0, true, 1 / 60, true)).toBe(1);
});

it.each([390 / 844, 16 / 9])(
  '이력서 앞으로 다가가면 화면 비율 %f에서도 책과 캐릭터를 더 가까이 보여야 한다',
  aspect => {
    const look = { yaw: 0, pitch: (11 * Math.PI) / 180, zoom: 1 };
    const entry = officeView(OFFICE_ENTRY, aspect, look, 0);
    const front = officeView({ x: 0, z: 0.9 }, aspect, look, 0);
    expect(front.pitch).toBeCloseTo(entry.pitch, 2);
    for (const [view, z] of [
      [entry, OFFICE_ENTRY.z],
      [front, 0.9],
    ] as const) {
      const height = (y: number) => Math.tan(Math.atan2(view.y - y, view.z - z) - view.pitch);
      const fraction = (height(0) - height(1.4)) / (2 * Math.tan((view.fov * Math.PI) / 360));
      expect(fraction).toBeCloseTo(aspect < 1 ? 0.22 : 0.28, 1);
    }
    const distance = (camera: typeof entry) => Math.hypot(camera.y - DESK_HEIGHT, camera.z);
    expect(distance(front)).toBeLessThan(distance(entry) * 0.88);
  },
);
