// @vitest-environment node
import {
  AppBase,
  AppOptions,
  type CameraComponent,
  Entity,
  NullGraphicsDevice,
  RenderComponentSystem,
  StandardMaterial,
} from 'playcanvas';
import { expect, it, vi } from 'vitest';

import { createLabBook } from '@/widgets/project-lab/model/playcanvas/lab-book';

const { print, setBrightness } = vi.hoisted(() => ({ print: vi.fn(), setBrightness: vi.fn() }));
vi.mock('@/widgets/project-lab/model/playcanvas/lab-paper', () => ({
  createSpread: () => ({ left: { bend: vi.fn() }, right: { bend: vi.fn() }, print, setBrightness }),
}));

it('노트를 덮어 책상으로 돌려놓으면 처음의 그림으로 한 번만 돌아가고 다시 열면 같은 글도 표시해야 한다', () => {
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [RenderComponentSystem];
  app.init(options);
  const material = new StandardMaterial();
  try {
    const book = createLabBook(app, app.root, material, vi.fn());
    const camera = { entity: new Entity('eye', app) } as CameraComponent;
    const page = {
      index: 0,
      locale: 'ko',
      left: {
        title: '관측 일지',
        summary: '달을 관찰한 기록',
        date: null,
        thumbnail: null,
        linkLabel: null,
        href: null,
      },
      right: null,
    } as const;
    const step = (reading: boolean) =>
      book.update(1 / 60, camera, 1.5, reading, reading ? page : null, true, 32);
    book.setDeskBrightness(0.28);
    step(true);
    step(false);
    step(false);
    step(true);
    expect(print.mock.calls).toEqual([[null], [page], [null], [page]]);
    expect(setBrightness.mock.calls).toEqual([[0.28], [1], [0.28], [1]]);
  } finally {
    material.destroy();
    app.destroy();
  }
});
