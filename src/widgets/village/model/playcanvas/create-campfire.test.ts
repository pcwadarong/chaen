/* @vitest-environment node */
import {
  AppBase,
  AppOptions,
  CameraComponentSystem,
  Entity,
  LightComponentSystem,
  NullGraphicsDevice,
  RenderComponentSystem,
} from 'playcanvas';
import { assert, expect, it, onTestFinished } from 'vitest';

import { fireLevel } from '@/widgets/village/model/playcanvas/campfire-noise';
import { createCampfire } from '@/widgets/village/model/playcanvas/create-campfire';
import { createVillageView } from '@/widgets/village/model/playcanvas/village-view';
import { CAMPFIRE } from '@/widgets/village/model/village-map';
import { VILLAGE_MOODS, type VillageMood } from '@/widgets/village/model/village-mood';

/** 마을의 나머지 소품 없이 화덕만 내려다보고, 테스트가 끝나면 그래픽 장치를 반납합니다. */
const setup = (mood: VillageMood) => {
  const canvas = { width: 640, height: 480 } as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [CameraComponentSystem, LightComponentSystem, RenderComponentSystem];
  app.init(options);
  onTestFinished(() => app.destroy());
  const view = new Entity('camera', app);
  app.root.addChild(view);
  view.addComponent('camera');
  view.setPosition(CAMPFIRE.x, 6, CAMPFIRE.z);
  view.setEulerAngles(-90, 0, 0);
  const fire = createCampfire(app, view, mood);
  const updateView = createVillageView(fire);
  updateView(view.camera!.camera);
  const root = app.root.findByName('campfire');
  assert.instanceOf(root, Entity);
  const lamp = root.findComponent('light');
  assert.exists(lamp);
  return { fire, lamp, root, updateView, view };
};

it('동작을 줄이거나 화덕이 시야 밖에 있으면 불꽃이 멈추고 다시 보이면 그 시점부터 이어져야 한다', () => {
  const { fire, root, updateView, view } = setup(VILLAGE_MOODS.morning);
  const flame = root
    .findComponents('render')
    .flatMap(render => render.meshInstances)
    .find(mesh => mesh.material?.getParameter('uTime'))?.material;
  assert.exists(flame);
  /** 불꽃 재질이 셰이더에 넘긴 경과 시간입니다. */
  const time = () => (flame.getParameter('uTime') as { data: number }).data;
  const start = time();
  fire.update(0.1, false);
  const running = time();
  expect(running).toBeGreaterThan(start);
  fire.update(0.1, true);
  expect(time()).toBe(running);
  view.setPosition(0, 6, 0);
  updateView(view.camera!.camera);
  fire.update(0.1, false);
  expect(time()).toBe(running);
  view.setPosition(CAMPFIRE.x, 6, CAMPFIRE.z);
  updateView(view.camera!.camera);
  fire.update(0.1, false);
  expect(time() - running).toBeCloseTo(running - start);
});

it('아침의 밝기는 유지하고 저녁에는 캐릭터를 비추는 불빛이 아침의 세 배를 넘지 않아야 한다', () => {
  const morning = setup(VILLAGE_MOODS.morning);
  const evening = setup(VILLAGE_MOODS.evening);
  morning.fire.update(0.1, true);
  evening.fire.update(0.1, true);
  expect(morning.lamp.intensity).toBeCloseTo(0.75 * fireLevel(0) ** 2);
  expect(evening.lamp.intensity).toBeGreaterThan(morning.lamp.intensity);
  expect(evening.lamp.intensity).toBeLessThanOrEqual(3 * morning.lamp.intensity);
});

it('불티 중 10~15%만 3초 넘게 떠오르고 최고점도 메시와 화덕의 시야 범위 안에 있어야 한다', () => {
  const { fire, root } = setup(VILLAGE_MOODS.evening);
  const sparks = root.findByName('embers');
  assert.instanceOf(sparks, Entity);
  const instance = sparks.render!.meshInstances[0];
  const seeds: number[] = [];
  assert.exists(instance.mesh);
  instance.mesh.getUvs(1, seeds);
  // 네 꼭짓점이 공유하는 출발 시점과 수명으로 감속한 불티의 최고점을 계산합니다.
  let lingering = 0;
  let peak = 0;
  for (let i = 0; i < seeds.length; i += 8) {
    const life = seeds[i + 1];
    if (life > 3) lingering++;
    const speed = 0.8 + 1.2 * ((seeds[i] * 7.31) % 1);
    peak = Math.max(peak, 0.7 * speed * life);
  }
  expect(seeds.length / 8).toBe(70);
  expect(lingering).toBeGreaterThanOrEqual(7);
  expect(lingering).toBeLessThanOrEqual(10);
  expect(peak).toBeGreaterThan(4.2);
  const tip = sparks.getPosition().clone();
  tip.y += peak * sparks.getLocalScale().y;
  expect(instance.aabb.containsPoint(tip)).toBe(true);
  expect(fire.bounds.containsPoint(tip)).toBe(true);
});

it('화덕을 옆에서 보면 불꽃만 카메라를 향하고 불티가 떠오르는 방향은 고정돼야 한다', () => {
  const { root, view, updateView } = setup(VILLAGE_MOODS.morning);
  const sparks = root.findByName('embers');
  assert.exists(sparks);
  const before = sparks.getRotation().clone();
  view.setPosition(CAMPFIRE.x + 3, root.getPosition().y, CAMPFIRE.z);
  view.lookAt(root.getPosition());
  updateView(view.camera!.camera);
  expect(sparks.getRotation().equalsApprox(before)).toBe(true);
  const flame = root.findComponents('render').find(render => render.entity !== sparks);
  assert.exists(flame);
  expect(Math.abs(flame.entity.forward.x)).toBeCloseTo(1);
});
