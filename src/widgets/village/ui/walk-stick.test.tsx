import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { WalkStick } from '@/widgets/village/ui/walk-stick';

/** 가운데가 (100, 100)이고 손잡이가 26px 움직이는 조이스틱을 엽니다. */
const openStick = () => {
  const onMove = vi.fn();
  render(<WalkStick onMove={onMove} />);
  const stick = screen.getByTestId('walk-stick');
  stick.setPointerCapture = vi.fn();
  stick.getBoundingClientRect = () => new DOMRect(52, 52, 96, 96);
  Object.defineProperty(stick, 'offsetWidth', { value: 96 });
  Object.defineProperty(stick.firstElementChild, 'offsetWidth', { value: 44 });

  return { onMove, stick };
};

describe('WalkStick', () => {
  it('조금 밀면 걷고, 끝까지 밀면 뛰는 표시로 바뀌어야 한다', () => {
    const { onMove, stick } = openStick();
    fireEvent.pointerDown(stick, { clientX: 100, clientY: 87, pointerId: 1 });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 0.5 });
    expect(stick.dataset.running).toBe('false');

    fireEvent.pointerMove(stick, { clientX: 100, clientY: 20, pointerId: 1 });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 1 });
    expect(stick.dataset.running).toBe('true');
  });

  it('다른 손가락이 움직이면, 걷는 방향이 바뀌지 않아야 한다', () => {
    const { onMove, stick } = openStick();
    fireEvent.pointerDown(stick, { clientX: 100, clientY: 87, pointerId: 1 });
    const calls = onMove.mock.calls.length;
    fireEvent.pointerMove(stick, { clientX: 150, clientY: 100, pointerId: 2 });

    expect(onMove).toHaveBeenCalledTimes(calls);
  });

  it('손을 떼거나 다른 앱으로 넘어가면, 멈춰야 한다', () => {
    const { onMove, stick } = openStick();
    fireEvent.pointerDown(stick, { clientX: 100, clientY: 20, pointerId: 1 });
    fireEvent.lostPointerCapture(stick, { pointerId: 1 });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 0 });

    fireEvent.pointerDown(stick, { clientX: 100, clientY: 20, pointerId: 2 });
    fireEvent.blur(window);
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 0 });
    expect(stick.dataset.running).toBe('false');
  });
});
