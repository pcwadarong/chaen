// @vitest-environment node
import { expect, it } from 'vitest';

import { createTapTracker } from '@/shared/lib/dom/tap';

const point = { pointerId: 1, button: 0, isPrimary: true, clientX: 1, clientY: 10 };

it('한 손가락으로 같은 자리를 누르면 한 번만 탭으로 인식해야 한다', () => {
  const tap = createTapTracker();
  tap.down(point);
  expect(tap.up({ ...point, clientY: 13 })).toBe(true);
  expect(tap.up(point)).toBe(false);
});

it('끌었다 돌아오거나 취소하거나 두 손가락을 쓴 뒤에는 배경에서 손을 떼어도 닫지 않아야 한다', () => {
  const tap = createTapTracker();
  tap.down(point);
  tap.move({ ...point, clientX: 44 });
  expect(tap.up(point)).toBe(false);
  tap.down(point);
  tap.cancel();
  expect(tap.up(point)).toBe(false);
  tap.down(point);
  tap.down({ ...point, pointerId: 2, isPrimary: false });
  expect(tap.up(point)).toBe(false);
  tap.down(point);
  expect(tap.up({ ...point, clientY: 45 })).toBe(false);
  tap.down({ ...point, button: 2 });
  expect(tap.up(point)).toBe(false);
});
