import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { Modal } from '@/shared/ui/modal/modal';
import { Popover } from '@/shared/ui/popover/popover';

describe('Modal', () => {
  it('안쪽 포털이 열리면 그 안에서만 Tab이 순환하고 Escape는 한 번에 한 창만 닫아야 한다', async () => {
    const closeOuter = vi.fn();
    const closeInner = vi.fn();
    /** 수정 창을 같은 렌더 트리의 포털로 여는 상위 창입니다. */
    const dialogs = (isEditing: boolean) => (
      <React.StrictMode>
        <Modal ariaLabel="목록" closeAriaLabel="목록 닫기" isOpen onClose={closeOuter}>
          <button type="button">수정</button>
          <Modal
            ariaLabel="편집"
            closeAriaLabel="편집 닫기"
            isOpen={isEditing}
            onClose={closeInner}
          >
            <button type="button">저장</button>
          </Modal>
        </Modal>
      </React.StrictMode>
    );
    const { rerender, unmount } = render(dialogs(false));
    const trigger = screen.getByRole('button', { name: '수정' });
    trigger.focus();
    rerender(dialogs(true));
    const close = screen.getByRole('button', { name: '편집 닫기' });
    await waitFor(() => expect(document.activeElement).toBe(close));

    // 안쪽 첫 버튼에서 다음 버튼으로 가는 기본 동작은 바깥 창이 가로채지 않아야 합니다.
    expect(fireEvent.keyDown(close, { key: 'Tab' })).toBe(true);
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    const save = screen.getByRole('button', { name: '저장' });
    expect(document.activeElement).toBe(save);
    fireEvent.keyDown(save, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(closeInner).toHaveBeenCalledTimes(1);
    expect(closeOuter).not.toHaveBeenCalled();

    rerender(dialogs(false));
    expect(document.activeElement).toBe(trigger);
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(closeOuter).toHaveBeenCalledTimes(1);
    unmount();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeOuter).toHaveBeenCalledTimes(1);
    expect(closeInner).toHaveBeenCalledTimes(1);
  });

  it('모달과 내부 팝오버가 동시에 열리면 팝오버가 먼저 포커스와 Escape를 받아야 한다', async () => {
    const closeOuter = vi.fn();
    const changeOpen = vi.fn();
    /** 상위 모달에 포커스가 가기 전에 이미 열린 팝오버입니다. */
    const dialogs = (isOpen: boolean) => (
      <React.StrictMode>
        <Modal ariaLabel="목록" closeAriaLabel="목록 닫기" isOpen onClose={closeOuter}>
          <Popover isOpen={isOpen} onOpenChange={changeOpen} panelLabel="메뉴">
            <button type="button">삭제</button>
          </Popover>
        </Modal>
      </React.StrictMode>
    );
    const { rerender } = render(dialogs(true));
    const remove = screen.getByRole('button', { name: '삭제' });
    await waitFor(() => expect(document.activeElement).toBe(remove));
    fireEvent.keyDown(remove, { key: 'Escape' });
    expect(changeOpen).toHaveBeenCalledWith(false);
    expect(closeOuter).not.toHaveBeenCalled();

    rerender(dialogs(false));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '목록 닫기' }));
  });

  it('모달과 포털 팝오버가 함께 열리면 Escape로 팝오버만 닫혀야 한다', async () => {
    const closeOuter = vi.fn();
    const changeOpen = vi.fn();
    // StrictMode의 추가 effect 실행이 최초 등록 순서를 바꿀 수 있어 일반 마운트로 확인합니다.
    render(
      <Modal ariaLabel="목록" closeAriaLabel="목록 닫기" isOpen onClose={closeOuter}>
        <Popover isOpen onOpenChange={changeOpen} panelLabel="메뉴" renderInPortal>
          <button type="button">삭제</button>
        </Popover>
      </Modal>,
    );
    const remove = screen.getByRole('button', { name: '삭제' });
    await waitFor(() => expect(document.activeElement).toBe(remove));
    fireEvent.keyDown(remove, { key: 'Escape' });
    expect(changeOpen).toHaveBeenCalledWith(false);
    expect(closeOuter).not.toHaveBeenCalled();
  });

  it('다이얼로그 라벨을 제공하면 보조기기 이름으로 노출한다', async () => {
    render(
      <Modal
        ariaDescribedBy="modal-description"
        ariaLabelledBy="modal-title"
        closeAriaLabel="닫기"
        isOpen
        onClose={vi.fn()}
      >
        <div>
          <h2 id="modal-title">테스트 모달</h2>
          <p id="modal-description">설명 텍스트</p>
        </div>
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog', { name: '테스트 모달' });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('modal-title');
    expect(dialog.getAttribute('aria-describedby')).toBe('modal-description');
  });
});
