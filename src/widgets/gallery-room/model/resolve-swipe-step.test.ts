/* @vitest-environment node */

import { resolveSwipeStep } from '@/widgets/gallery-room/model/resolve-swipe-step';

describe('resolveSwipeStep', () => {
  it.each([
    ['왼쪽으로 빠르게 밀면', { deltaX: -80, deltaY: 6, durationMs: 160 }, 1],
    ['오른쪽으로 빠르게 밀면', { deltaX: 80, deltaY: -6, durationMs: 160 }, -1],
    ['천천히 끌면', { deltaX: -200, deltaY: 0, durationMs: 900 }, null],
    ['조금만 움직이면', { deltaX: -20, deltaY: 0, durationMs: 100 }, null],
    ['세로로 밀면', { deltaX: -60, deltaY: 120, durationMs: 160 }, null],
  ] as const)('%s, 이동 방향은 정해진 값이어야 한다', (_label, input, expected) => {
    expect(resolveSwipeStep(input)).toBe(expected);
  });
});
