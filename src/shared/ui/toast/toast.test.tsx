import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { ToastViewport } from '@/shared/ui/toast/toast';

describe('ToastViewport', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('상태별 토스트를 role과 설명 텍스트와 함께 렌더링한다', () => {
    render(
      <ToastViewport
        closeLabel="닫기"
        items={[
          {
            id: 'success-1',
            message: '저장되었습니다.',
            description: '댓글이 정상적으로 등록되었습니다.',
            tone: 'success',
          },
          { id: 'error-1', message: '실패했습니다.', tone: 'error' },
        ]}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByRole('status').textContent).toContain('저장되었습니다.');
    expect(screen.getByRole('status').textContent).toContain('댓글이 정상적으로 등록되었습니다.');
    expect(screen.getByRole('alert').textContent).toContain('실패했습니다.');
    expect(screen.getAllByRole('button', { name: '닫기' })).toHaveLength(2);
  });

  it('닫기 버튼 클릭 시 해당 토스트 id를 전달한다', () => {
    const onClose = vi.fn();

    render(
      <ToastViewport
        closeLabel="닫기"
        items={[{ id: 'toast-1', message: '저장되었습니다.', tone: 'success' }]}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));

    expect(onClose).toHaveBeenCalledWith('toast-1');
  });

  it('할 일이 있는 토스트면, 버튼을 눌러 바로 할 수 있어야 한다', () => {
    const onSelect = vi.fn();
    render(
      <ToastViewport
        closeLabel="닫기"
        onClose={() => undefined}
        items={[
          { action: { label: '불러오기', onSelect }, id: '1', message: '바뀌었어요', tone: 'info' },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '불러오기' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('성공이면 잠시 뒤 저절로 닫히고, 실패와 안내는 남아야 한다', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(
      <ToastViewport
        closeLabel="닫기"
        items={[
          { id: 'success', message: '저장했어요', tone: 'success' },
          { id: 'error', message: '저장하지 못했어요', tone: 'error' },
          { id: 'info', message: '바뀌었어요', tone: 'info' },
        ]}
        onClose={onClose}
      />,
    );

    act(() => void vi.advanceTimersByTime(60_000));

    expect(onClose.mock.calls).toEqual([['success']]);
  });

  it('성공 알림을 가리키고 있으면, 벗어날 때까지 닫히지 않아야 한다', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(
      <ToastViewport
        closeLabel="닫기"
        items={[{ id: '1', message: '저장했어요', tone: 'success' }]}
        onClose={onClose}
      />,
    );

    fireEvent.mouseEnter(screen.getByRole('status'));
    act(() => void vi.advanceTimersByTime(60_000));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseLeave(screen.getByRole('status'));
    act(() => void vi.advanceTimersByTime(60_000));
    expect(onClose).toHaveBeenCalledWith('1');
  });

  it('닫기 버튼에 초점이 있으면, 마우스가 벗어나도 닫히지 않아야 한다', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(
      <ToastViewport
        closeLabel="닫기"
        items={[{ id: '1', message: '저장했어요', tone: 'success' }]}
        onClose={onClose}
      />,
    );
    const button = screen.getByRole('button', { name: '닫기' });

    act(() => button.focus());
    fireEvent.mouseEnter(screen.getByRole('status'));
    fireEvent.mouseLeave(screen.getByRole('status'));
    act(() => void vi.advanceTimersByTime(60_000));
    expect(onClose).not.toHaveBeenCalled();

    act(() => button.blur());
    act(() => void vi.advanceTimersByTime(60_000));
    expect(onClose).toHaveBeenCalledWith('1');
  });

  it('알림을 띄우는 곳이 둘이면, 겹치지 않게 한자리에 모여야 한다', () => {
    const onClose = () => undefined;
    render(
      <>
        <ToastViewport
          closeLabel="닫기"
          items={[{ id: '1', message: '첫째', tone: 'error' }]}
          onClose={onClose}
        />
        <ToastViewport
          closeLabel="닫기"
          items={[{ id: '2', message: '둘째', tone: 'error' }]}
          onClose={onClose}
        />
      </>,
    );

    const [first, second] = screen.getAllByRole('alert');
    expect(first?.parentElement).toBe(second?.parentElement);
  });
});
