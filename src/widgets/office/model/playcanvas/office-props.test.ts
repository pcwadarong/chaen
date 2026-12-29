// @vitest-environment node
import {
  AppBase,
  AppOptions,
  NullGraphicsDevice,
  Quat,
  RenderComponentSystem,
  StandardMaterial,
  Vec3,
} from 'playcanvas';
import { expect, it } from 'vitest';

import { deskBatch } from '@/entities/walker/model/playcanvas/room-parts';
import { addOfficeProps } from '@/widgets/office/model/playcanvas/office-props';

it('프린터가 출력하는 동안 용지는 배출구 앞으로 전진하고, 들었다 놓으면 배출구로, 새로 시작하면 원래 위치로 돌아와야 한다', () => {
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [RenderComponentSystem];
  app.init(options);
  const paint = new StandardMaterial();
  try {
    const { hold, update } = addOfficeProps(app, app.root, deskBatch(), paint, paint);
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
  } finally {
    app.destroy();
    paint.destroy();
  }
});
