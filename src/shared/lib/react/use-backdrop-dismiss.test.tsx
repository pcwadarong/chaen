import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';

/** 포인터를 배경이 캡처하는 장면처럼, 누른 곳과 클릭이 전달되는 곳을 따로 지정합니다. */
const setup = () => {
  const onClose = vi.fn();
  /** 배경과 그 안쪽을 함께 렌더링합니다. */
  const Viewer = () => (
    <section aria-label="배경" {...useBackdropDismiss(onClose)}>
      <p>내용</p>
    </section>
  );
  render(<Viewer />);
  const backdrop = screen.getByRole('region', { name: '배경' });
  const content = screen.getByText('내용');
  /** jsdom에서도 기본 포인터와 두 번째 손가락을 구분합니다. */
  const pointer = (type: string, target = backdrop, x = 20, id = 1) =>
    fireEvent(
      target,
      new PointerEvent(type, { bubbles: true, clientX: x, pointerId: id, isPrimary: id === 1 }),
    );
  const click = () => fireEvent.click(backdrop, { detail: 1 });
  return { backdrop, content, pointer, click, onClose };
};

describe('배경에서 닫기', () => {
  it('배경을 짧게 누르면 클릭 시점에 한 번만 닫혀야 한다', () => {
    const { pointer, click, onClose } = setup();
    pointer('pointerdown');
    pointer('pointerup');
    expect(onClose).not.toHaveBeenCalled();
    click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('안쪽에서 시작한 손짓이 배경에 캡처돼도 창이 남아야 한다', () => {
    const { content, pointer, click, onClose } = setup();
    pointer('pointerdown', content);
    pointer('pointerup');
    click();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('배경이 포인터를 캡처했어도 안쪽에서 손을 떼면 창이 남아야 한다', () => {
    const { content, pointer, click, onClose } = setup();
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => content,
    });
    try {
      pointer('pointerdown');
      pointer('pointerup');
      click();
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(document, 'elementFromPoint');
    }
  });

  it('드래그 후 원점으로 돌아오거나 손가락을 더 대거나 누름이 취소되면 창이 남아야 한다', () => {
    const { backdrop, pointer, click, onClose } = setup();
    pointer('pointerdown');
    pointer('pointermove', backdrop, 100);
    pointer('pointerup');
    click();
    pointer('pointerdown');
    pointer('pointerdown', backdrop, 24, 2);
    pointer('pointerup');
    click();
    pointer('pointerdown');
    pointer('pointercancel');
    pointer('pointerup');
    click();
    expect(onClose).not.toHaveBeenCalled();
  });
});
