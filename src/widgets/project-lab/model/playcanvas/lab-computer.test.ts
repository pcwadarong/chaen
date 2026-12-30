// @vitest-environment node
import {
  AppBase,
  AppOptions,
  Entity,
  NullGraphicsDevice,
  RenderComponentSystem,
  StandardMaterial,
} from 'playcanvas';
import { expect, it, vi } from 'vitest';

import { deskBatch } from '@/entities/walker/model/playcanvas/room-parts';
import { createLabComputer } from '@/widgets/project-lab/model/playcanvas/lab-computer';

vi.mock('@/entities/walker/model/playcanvas/room-parts', async importOriginal => ({
  ...(await importOriginal<object>()),
  createDecal: (app: AppBase, parent: Entity, name: string) => {
    const entity = new Entity(name, app);
    parent.addChild(entity);
    return { entity, draw: vi.fn() };
  },
}));

it('프로젝트가 늘 때만 필요한 만큼 디스켓과 라벨을 만들고 묶음을 오가면 남는 칸을 숨겼다가 재사용해야 한다', () => {
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [RenderComponentSystem];
  app.init(options);
  const material = new StandardMaterial();
  try {
    const update = createLabComputer(app, app.root, material, deskBatch());
    const items = Array.from({ length: 8 }, (_, i) => ({
      id: String(i),
      title: String(i),
      description: null,
      thumbnail_url: null,
    }));
    update(0, [], -1, false, '열기');
    expect(app.root.findByName('disk-0')?.name).toBeUndefined();
    update(0, items.slice(0, 4), -1, false, '열기');
    expect(app.root.findByName('disk-3')?.findByName('label')).toBeTruthy();
    expect(app.root.findByName('disk-4')?.name).toBeUndefined();
    expect(update(0, items, 7, true, '열기').loaded).toBe(7);
    const eighth = app.root.findByName('disk-7');
    expect(eighth?.enabled).toBe(true);
    update(0, items.slice(0, 1), -1, false, '열기');
    expect(eighth?.enabled).toBe(false);
    expect(update(0.1, items, 7, false, '열기').moving).toBe(true);
    expect(update(2, items, 7, false, '열기').loaded).toBe(7);
    expect(app.root.findByName('disk-7')).toBe(eighth);
    expect(eighth?.enabled).toBe(true);
  } finally {
    app.destroy();
    material.destroy();
  }
});
