/* @vitest-environment node */

import {
  createSwipeTracker,
  resolveSwipeStep,
} from '@/widgets/gallery-room/model/resolve-swipe-step';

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

describe('createSwipeTracker', () => {
  const at = (pointerId: number, clientX: number, timeStamp: number) => ({
    clientX,
    clientY: 0,
    pointerId,
    timeStamp,
  });

  it('손가락 하나로 빠르게 밀면, 이동 방향을 돌려줘야 한다', () => {
    const tracker = createSwipeTracker();
    tracker.down(at(1, 200, 0));

    expect(tracker.up(at(1, 100, 100))).toBe(1);
  });

  it('두 번째 손가락이 닿은 뒤 첫 손가락을 제자리에서 떼면, 넘기지 않아야 한다', () => {
    const tracker = createSwipeTracker();
    tracker.down(at(1, 200, 0));
    tracker.down(at(2, 300, 50));

    expect(tracker.up(at(1, 200, 100))).toBeNull();
    expect(tracker.up(at(2, 300, 120))).toBeNull();
  });

  it('두 손가락으로 확대하며 크게 움직여도, 넘기지 않아야 한다', () => {
    const tracker = createSwipeTracker();
    tracker.down(at(1, 200, 0));
    tracker.down(at(2, 210, 10));

    expect(tracker.up(at(1, 60, 150))).toBeNull();
    expect(tracker.up(at(2, 360, 150))).toBeNull();
  });

  it('두 손가락을 모두 뗀 뒤 한 손가락으로 밀면, 다시 넘겨야 한다', () => {
    const tracker = createSwipeTracker();
    tracker.down(at(1, 200, 0));
    tracker.down(at(2, 300, 50));
    tracker.up(at(1, 200, 100));
    tracker.up(at(2, 300, 120));
    tracker.down(at(3, 100, 200));

    expect(tracker.up(at(3, 200, 300))).toBe(-1);
  });

  it('브라우저가 확대나 스크롤로 동작을 가져가면, 넘기지 않아야 한다', () => {
    const tracker = createSwipeTracker();
    tracker.down(at(1, 200, 0));
    tracker.cancel(at(1, 200, 50));

    expect(tracker.up(at(1, 80, 100))).toBeNull();
  });
});
