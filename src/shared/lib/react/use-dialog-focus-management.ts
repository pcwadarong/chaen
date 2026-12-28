import { type RefObject, useEffect, useRef } from 'react';

import { getFocusableElements } from '@/shared/lib/a11y/get-focusable-elements';

type UseDialogFocusManagementParams = {
  /** 포털 밖에 남는 트리거입니다. 패널과 상위 창의 소속 관계를 확인할 때 씁니다. */
  anchorRef?: RefObject<HTMLElement | null>;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  isEnabled: boolean;
  onEscape: () => void;
  restoreFocusRef?: RefObject<boolean>;
};

type ActiveDialog = {
  anchor: HTMLElement;
  container: HTMLElement;
  handleKeydown: (event: KeyboardEvent) => void;
  previous: HTMLElement | null;
  requestFocus: () => void;
};

const dialogs: ActiveDialog[] = [];

/** 키 처리 도중 맨 위 창이 닫혀도 같은 키가 아래 창까지 전달되지 않도록 한 번만 호출합니다. */
const handleDialogKeydown = (event: KeyboardEvent) => dialogs.at(-1)?.handleKeydown(event);

/**
 * 다이얼로그/모달의 공통 포커스 관리 규칙을 제공합니다.
 * 열릴 때 초기 포커스를 이동하고, `Tab` 순환을 강제하며, 닫힐 때 이전 포커스를 복원합니다.
 */
export const useDialogFocusManagement = ({
  anchorRef,
  containerRef,
  initialFocusRef,
  isEnabled,
  onEscape,
  restoreFocusRef,
}: UseDialogFocusManagementParams) => {
  const onEscapeRef = useRef(onEscape);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    const container = containerRef.current;
    if (!isEnabled || !container) return;

    /** 같은 프레임에 다른 창이 열렸다면 그 창에 초기 포커스를 맡깁니다. */
    const requestFocus = () => {
      if (dialogs.at(-1) !== dialog) return;

      // 초기 포커스 요소가 없거나 유효하지 않으면 다이얼로그 내의 첫 번째 포커스 가능한 요소로 이동
      const fallbackTarget =
        initialFocusRef?.current ?? getFocusableElements(container)[0] ?? container;
      fallbackTarget.focus();
    };

    /** Escape로 현재 창을 닫고 Tab으로 창 안의 포커스를 순환시킵니다. */
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onEscapeRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      // 다이얼로그 내의 포커스 가능한 요소들을 가져옴
      const focusableElements = getFocusableElements(container);

      // 포커스 가능한 요소가 없으면 다이얼로그 자체에 포커스를 유지
      if (focusableElements.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      // 현재 활성 요소의 인덱스를 찾음
      const activeElement = document.activeElement as HTMLElement | null;
      const activeIndex = activeElement ? focusableElements.indexOf(activeElement) : -1;

      // Shift+Tab: 첫 번째 요소에서 뒤로 이동 시 마지막 요소로
      if (event.shiftKey && (activeIndex <= 0 || activeIndex === -1)) {
        event.preventDefault();
        focusableElements[focusableElements.length - 1]?.focus();
        return;
      }

      // Tab: 마지막 요소에서 앞으로 이동 시 첫 번째 요소로
      if (!event.shiftKey && (activeIndex === -1 || activeIndex === focusableElements.length - 1)) {
        event.preventDefault();
        focusableElements[0]?.focus();
      }
    };

    const dialog: ActiveDialog = {
      anchor: anchorRef?.current ?? container,
      container,
      handleKeydown,
      previous: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      requestFocus,
    };
    // 자식 effect가 먼저 실행돼도 포털 트리거의 위치로 부모를 자식 아래에 넣습니다.
    const child = dialogs.findIndex(active => container.contains(active.anchor));
    dialogs.splice(child < 0 ? dialogs.length : child, 0, dialog);
    if (dialogs.length === 1) window.addEventListener('keydown', handleDialogKeydown);
    const rafId = window.requestAnimationFrame(requestFocus);

    return () => {
      window.cancelAnimationFrame(rafId);
      const index = dialogs.indexOf(dialog);
      dialogs.splice(index, 1);
      if (!dialogs.length) window.removeEventListener('keydown', handleDialogKeydown);

      const child = dialogs[index];
      const parent = dialogs.at(-1);
      if (child) {
        // 상위 창이 먼저 사라지면 마지막 창이 닫힐 때 복원할 자리를 물려줍니다.
        child.previous = dialog.previous;
      } else if (restoreFocusRef?.current !== false) {
        if (parent && !parent.container.contains(dialog.previous)) parent.requestFocus();
        else dialog.previous?.focus();
      }
      if (restoreFocusRef) {
        restoreFocusRef.current = true;
      }
    };
  }, [anchorRef, containerRef, initialFocusRef, isEnabled, restoreFocusRef]);
};
