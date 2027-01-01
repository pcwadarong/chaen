// @vitest-environment node
import {
  AppBase,
  AppOptions,
  type Entity,
  NullGraphicsDevice,
  Quat,
  RenderComponentSystem,
  StandardMaterial,
  Texture,
  Vec3,
} from 'playcanvas';
import { expect, it, onTestFinished } from 'vitest';

import { deskBatch } from '@/entities/walker/model/playcanvas/room-parts';
import { encodeSurface } from '@/entities/walker/model/playcanvas/surface';
import { addOfficeProps } from '@/widgets/office/model/playcanvas/office-props';
import { addOfficeWalls } from '@/widgets/office/model/playcanvas/office-walls';

/** 실제 메시를 만들되 창이나 GPU가 필요 없는 방에서 위치를 확인하고 테스트가 끝나면 정리합니다. */
const setupOffice = () => {
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [RenderComponentSystem];
  app.init(options);
  const paint = new StandardMaterial();
  onTestFinished(() => {
    app.destroy();
    paint.destroy();
  });
  const batch = deskBatch();
  const { update, hold } = addOfficeProps(app, app.root, batch, paint, paint);
  return { app, batch, update, hold, paint };
};

it('프린터가 출력하는 동안 용지는 배출구 앞으로 전진하고, 들었다 놓으면 배출구로, 새로 시작하면 원래 위치로 돌아와야 한다', () => {
  const { app, hold, update } = setupOffice();
  const paper = app.root.findByName('printout')!;
  const rest = paper.getPosition().clone();
  expect(update(0, 'off')).toBe(false);
  expect(update(0, 'green')).toBe(true);
  expect(update(0.5, 'green')).toBe(true);
  expect(update(0.5, 'green')).toBe(false);
  const midway = paper.getPosition().clone();
  update(1, 'green');
  const printed = paper.getPosition().clone();
  expect(midway.z).toBeGreaterThan(rest.z);
  expect(printed.z).toBeGreaterThan(midway.z);
  expect(printed.y).toBeLessThan(rest.y);
  const eye = new Vec3(1, 2, 3);
  hold(1, eye, new Quat());
  expect(paper.getPosition()).toEqual(eye);
  hold(0, eye, new Quat());
  expect(paper.getPosition()).toEqual(printed);
  update(0, 'off');
  expect(paper.getPosition()).toEqual(rest);
});

it('탁자 위 게임기와 스탠드는 캐릭터의 눈높이 근처에 놓이고 출력물은 그보다 아래에서 나와야 한다', () => {
  const { app, batch, update } = setupOffice();
  const mesh = batch.build(app.graphicsDevice);
  const positions: number[] = [];
  mesh.getPositions(positions);
  let consoleTop = 0,
    lampTop = 0,
    bookTop = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i],
      y = positions[i + 1];
    if (x < -1.7) consoleTop = Math.max(consoleTop, y);
    else if (x < -0.74) lampTop = Math.max(lampTop, y);
    else if (Math.abs(x) < 0.5) bookTop = Math.max(bookTop, y);
  }
  mesh.destroy();
  expect(consoleTop).toBeGreaterThan(1);
  expect(consoleTop).toBeLessThan(1.2);
  expect(lampTop).toBeGreaterThan(1.35);
  expect(lampTop).toBeLessThan(1.52);
  expect(bookTop).toBeGreaterThan(1.06);
  expect(bookTop).toBeLessThan(1.23);
  update(1, 'green');
  expect(app.root.findByName('printout')!.getPosition().y).toBeLessThan(1.1);
});

it('사무실 문간 쪽으로 색이 흐려지는 옆벽에도 창 주변과 같은 회벽 결이 남아야 한다', () => {
  const { app, paint } = setupOffice();
  const garden = new Texture(app.graphicsDevice);
  onTestFinished(() => garden.destroy());
  addOfficeWalls(app, app.root, paint, garden);
  const wall = app.root.findByName('office-side-walls') as Entity;
  const colors: number[] = [];
  wall.render!.meshInstances[0].mesh!.getColors(colors);
  expect(new Set(colors.filter((_, index) => index % 4 === 3))).toEqual(
    new Set([encodeSurface('plaster')]),
  );
});
