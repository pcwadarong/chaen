import { act, renderHook } from '@testing-library/react';

import { useEditorPaneMode } from '@/widgets/editor/ui/core/use-editor-pane-mode';

describe('useEditorPaneMode', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('고른 보기 방식이 있으면 다음에 열 때도 그 방식으로 시작한다', () => {
    const first = renderHook(() => useEditorPaneMode(false));

    expect(first.result.current.paneMode).toBe('split');
    act(() => first.result.current.changePaneMode('edit'));
    first.unmount();

    const second = renderHook(() => useEditorPaneMode(false));

    expect(second.result.current.paneMode).toBe('edit');
  });

  it('저장된 값이 보기 방식이 아니면 기본값인 나란히를 유지한다', () => {
    window.localStorage.setItem('editor-pane-mode', 'unknown');

    const { result } = renderHook(() => useEditorPaneMode(false));

    expect(result.current.paneMode).toBe('split');
  });

  it('좁은 화면에서 나란히가 골라져 있으면 편집으로 보여주고, 넓어지면 나란히로 돌아온다', () => {
    const { result, rerender } = renderHook(({ isMobile }) => useEditorPaneMode(isMobile), {
      initialProps: { isMobile: true },
    });

    expect(result.current.paneMode).toBe('edit');
    expect(result.current.availableModes).toEqual(['edit', 'preview']);

    rerender({ isMobile: false });

    expect(result.current.paneMode).toBe('split');
  });
});
