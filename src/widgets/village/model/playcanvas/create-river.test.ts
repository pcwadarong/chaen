/* @vitest-environment node */
import {
  AppBase,
  AppOptions,
  CameraComponentSystem,
  Entity,
  LAYERID_WORLD,
  NullGraphicsDevice,
  RenderComponentSystem,
} from 'playcanvas';
import { assert, expect, it } from 'vitest';

import { createRiver } from '@/widgets/village/model/playcanvas/create-river';
import { createVillageView } from '@/widgets/village/model/playcanvas/village-view';
import { VILLAGE_MOODS } from '@/widgets/village/model/village-mood';
import { RIVER_LINE } from '@/widgets/village/model/village-river';

it('강의 일부만 보여도 흐르고 물길에서 벗어나면 멈추며, 다시 보일 때 이전 발자국 물결이 남지 않아야 한다', () => {
  const canvas = { width: 640, height: 480 } as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [CameraComponentSystem, RenderComponentSystem];
  app.init(options);
  try {
    const river = createRiver(app, VILLAGE_MOODS.morning, [34, 105]);
    app.root.addChild(river.water);
    const material = river.water.render!.meshInstances[0].material;
    assert.exists(material);
    /** PlayCanvas가 object로 노출하는 셰이더 인자에서 현재 값을 읽습니다. */
    const parameter = (name: string) => (material.getParameter(name) as { data: unknown }).data;
    const view = new Entity('camera', app);
    app.root.addChild(view);
    view.addComponent('camera', { fov: 12 });
    view.setEulerAngles(-90, 0, 0);
    const updateView = createVillageView(river);
    const camera = view.camera!.camera;
    // 물이 안 보이는 광장에서 시작해도 첫 렌더 전까지 수면 셰이더를 준비할 수 있어야 합니다.
    const layer = app.scene.layers.getLayerById(LAYERID_WORLD)!;
    const surface = river.water.render!.meshInstances[0];
    view.setPosition(0, 5, 9);
    updateView(camera);
    river.flow(0.1);
    expect(layer.meshInstances).toContain(surface);
    expect(parameter('uTime')).toBe(0);
    app.fire('prerender');
    expect(layer.meshInstances).not.toContain(surface);

    // 좁은 시야로 각 굽이를 내려다보면 상류와 하류 끝까지 수면이 보여야 합니다.
    for (const { x, z } of RIVER_LINE) {
      view.setPosition(x, 5, z);
      updateView(camera);
      expect(river.water.enabled).toBe(true);
    }
    river.flow(0.1);
    const time = parameter('uTime') as number;
    expect(time).toBeGreaterThan(0);
    river.ring(RIVER_LINE[0], 1);
    const rings = parameter('uRings[0]') as Float32Array;
    expect(rings[3]).toBe(1);

    // 광장은 강 전체의 경계 안에 있지만, 바로 아래에는 물길이 없습니다.
    view.setPosition(0, 5, 9);
    updateView(camera);
    expect(river.water.enabled).toBe(false);
    river.flow(1);
    river.ring(RIVER_LINE[0], 1);
    river.surround(RIVER_LINE[0], 1);
    expect(parameter('uTime')).toBe(time);
    expect(parameter('uWader')).toEqual([0, 0, 0]);

    const edge = RIVER_LINE[0];
    view.setPosition(edge.x, 5, edge.z);
    updateView(camera);
    river.flow(0.1);
    expect(river.water.enabled).toBe(true);
    expect(parameter('uTime')).toBeGreaterThan(time);
    expect(rings.every((value, index) => index % 4 !== 3 || value === 0)).toBe(true);
  } finally {
    app.destroy();
  }
});
