// @vitest-environment node
import { expect, it } from 'vitest';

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
