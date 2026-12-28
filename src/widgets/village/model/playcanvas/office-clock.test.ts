/* @vitest-environment node */

import { GraphNode } from 'playcanvas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createOfficeClock } from '@/widgets/village/model/playcanvas/office-clock';

describe('사무실 시계', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('지역 시각이 3시 30분이면 시침은 3과 4 사이, 분침은 6을 가리키고 같은 분에는 다시 돌지 않아야 한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 3, 30));
    const root = new GraphNode();
    const hour = new GraphNode('office-hour');
    const minute = new GraphNode('office-minute');
    root.addChild(hour);
    root.addChild(minute);
    const rotateHour = vi.spyOn(hour, 'setLocalEulerAngles');
    const rotateMinute = vi.spyOn(minute, 'setLocalEulerAngles');
    const update = createOfficeClock(root);

    update();
    vi.setSystemTime(new Date(2026, 0, 1, 3, 30, 59));
    update();
    expect(rotateHour).toHaveBeenCalledExactlyOnceWith(0, 0, -105);
    expect(rotateMinute).toHaveBeenCalledExactlyOnceWith(0, 0, -180);

    vi.setSystemTime(new Date(2026, 0, 1, 15, 30));
    update();
    expect(rotateHour).toHaveBeenLastCalledWith(0, 0, -105);
    expect(rotateMinute).toHaveBeenLastCalledWith(0, 0, -180);

    // 탭이 멈춘 동안 한 시간 이상 지나도 분 숫자만 보고 갱신을 건너뛰면 안 됩니다.
    vi.setSystemTime(new Date(2026, 0, 1, 16, 30));
    update();
    expect(rotateHour).toHaveBeenLastCalledWith(0, 0, -135);

    vi.setSystemTime(new Date(2026, 0, 2, 0, 5));
    update();
    expect(rotateHour).toHaveBeenLastCalledWith(0, 0, -2.5);
    expect(rotateMinute).toHaveBeenLastCalledWith(0, 0, -30);
  });

  it('사무실 모델이 없어도 시계 갱신은 오류 없이 끝나야 한다', () => {
    const update = createOfficeClock(new GraphNode());
    expect(update).not.toThrow();
  });
});
