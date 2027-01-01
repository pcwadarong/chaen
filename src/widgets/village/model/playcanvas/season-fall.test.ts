// @vitest-environment node
import { AppBase, AppOptions, Entity, NullGraphicsDevice, RenderComponentSystem } from 'playcanvas';
import { assert, expect, it, onTestFinished } from 'vitest';

import { createSeasonFall } from '@/widgets/village/model/playcanvas/season-fall';

/** 실제 브라우저 없이 계절 효과가 장면에 들어오고 빠지는 시점을 확인합니다. */
const setup = () => {
  const canvas = { width: 640, height: 480 } as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  options.componentSystems = [RenderComponentSystem];
  app.init(options);
  onTestFinished(() => app.destroy());
  return app;
};

it.each(['spring', 'winter'] as const)(
  '%s에 동작 줄이기를 켜면 낙하 효과를 감추고 끄면 한 메시로 이어 그려야 한다',
  season => {
    const app = setup();
    const update = createSeasonFall(app, season, 'morning');
    assert.exists(update);
    update(0.1, true);
    expect(app.root.children).toHaveLength(0);
    update(0.1, false);
    const node = app.root.children[0];
    assert.instanceOf(node, Entity);
    expect(node.render?.castShadows).toBe(false);
    expect(node.render?.meshInstances).toHaveLength(1);
    expect(update(0.1, true)).toBe(true);
    expect(update(0.1, true)).toBe(false);
    expect(node.enabled).toBe(false);
    update(0.1, false);
    expect(node.enabled).toBe(true);
    expect(app.root.children).toHaveLength(1);
  },
);

it('여름과 가을에는 낙하 효과를 갱신할 필요가 없어야 한다', () => {
  const app = setup();
  for (const season of ['summer', 'autumn'] as const)
    expect(createSeasonFall(app, season, 'morning')).toBeUndefined();
});
