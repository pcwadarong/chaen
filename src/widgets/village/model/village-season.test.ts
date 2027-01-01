// @vitest-environment node
import { Color } from 'playcanvas';
import { expect, it } from 'vitest';

import { springTree } from '@/widgets/village/model/village-leaves';
import { VILLAGE_MOODS, villageMood } from '@/widgets/village/model/village-mood';
import { resolveVillageSeason } from '@/widgets/village/model/village-season';

it.each([
  [3, 5, 'spring'],
  [6, 8, 'summer'],
  [9, 11, 'autumn'],
  [12, 2, 'winter'],
] as const)('%i월부터 %i월까지 마을 풍경은 %s이어야 한다', (first, last, season) => {
  expect(resolveVillageSeason(first)).toBe(season);
  expect(resolveVillageSeason((first % 12) + 1)).toBe(season);
  expect(resolveVillageSeason(last)).toBe(season);
});

it('미리 볼 계절이 유효할 때만 이번 달의 계절보다 우선해야 한다', () => {
  expect(resolveVillageSeason(7, 'winter')).toBe('winter');
  expect(resolveVillageSeason(7, 'unknown')).toBe('summer');
  expect(resolveVillageSeason(7, null)).toBe('summer');
});

it('낮에는 가을의 직사광이 푸르고 겨울 그늘은 여름보다 밝아야 한다', () => {
  const autumn = villageMood('morning', 'autumn');
  const winter = villageMood('morning', 'winter');
  const summer = villageMood('morning', 'summer');
  const sun = new Color().fromString(autumn.sun.color);
  expect(sun.b).toBeGreaterThan(sun.r);
  expect(new Color().fromString(winter.ambient).g).toBeGreaterThan(
    new Color().fromString(summer.ambient).g,
  );
  expect(villageMood('sunset', 'summer').sun).toEqual(VILLAGE_MOODS.sunset.sun);
});

it('봄에는 꽃이 핀 나무만 주변을 꽃잎 색으로 물들여야 한다', () => {
  expect(springTree(0).blossom).toBe(true);
  expect(springTree(1).blossom).toBe(false);
  expect(springTree(2).blossom).toBe(true);
  expect(springTree(3).blossom).toBe(false);
  expect(springTree(4)).toEqual(springTree(0));
});

it('낮에는 다리 너머부터 계절빛으로 흐려지고 겨울에는 같은 거리에서 안개가 더 짙어야 한다', () => {
  const spring = villageMood('morning', 'spring').fog;
  const summer = villageMood('morning', 'summer').fog;
  const autumn = villageMood('morning', 'autumn').fog;
  const winter = villageMood('morning', 'winter').fog;
  for (const fog of [spring, summer, autumn, winter]) {
    expect(fog.start).toBe(20);
    expect(fog.end).toBeGreaterThan(fog.start);
  }
  expect(summer.end).toBe(101);
  expect(winter.end).toBeLessThan(summer.end);
  const pink = new Color().fromString(spring.color);
  expect(pink.r).toBeGreaterThan(pink.g);
  for (const fog of [summer, autumn]) {
    const cool = new Color().fromString(fog.color);
    expect(cool.b).toBeGreaterThan(cool.r);
  }
});

it.each(['dawn', 'sunset', 'evening'] as const)(
  '%s에는 먼 풍경이 그 시간의 지평선 색으로 이어져야 한다',
  time => {
    const mood = villageMood(time, 'winter');
    expect(mood.fog.color).toBe(mood.sky[2]);
  },
);
