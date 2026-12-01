import { useCallback, useEffect, useState } from 'react';

import type { EditorPaneMode } from '@/widgets/editor/ui/core/editor-core.types';

const PANE_MODE_STORAGE_KEY = 'editor-pane-mode';

const PANE_MODES: readonly EditorPaneMode[] = ['edit', 'split', 'preview'];

/**
 * 저장소에서 읽은 값이 실제 보기 방식인지 확인합니다.
 */
const isPaneMode = (value: string | null): value is EditorPaneMode =>
  PANE_MODES.some(mode => mode === value);

/**
 * 본문만·나란히·미리보기 중 무엇을 볼지 관리하고, 고른 방식을 다음에 열 때도 유지합니다.
 *
 * @param isMobileLayout 나란히 볼 폭이 없는 화면인지 여부입니다.
 * @returns 화면에 적용할 보기 방식, 고를 수 있는 목록, 변경 함수를 반환합니다.
 */
export const useEditorPaneMode = (isMobileLayout: boolean) => {
  const [selectedMode, setSelectedMode] = useState<EditorPaneMode>('split');

  // 서버가 그린 화면과 어긋나지 않도록 저장된 값은 마운트한 뒤에 읽습니다.
  useEffect(() => {
    try {
      const storedMode = window.localStorage.getItem(PANE_MODE_STORAGE_KEY);

      if (isPaneMode(storedMode)) setSelectedMode(storedMode);
    } catch {
      // 저장소를 막아 둔 브라우저에서는 기본 보기 방식을 씁니다.
    }
  }, []);

  /**
   * 보기 방식을 바꾸고 저장합니다.
   */
  const changePaneMode = useCallback((nextMode: EditorPaneMode) => {
    setSelectedMode(nextMode);

    try {
      window.localStorage.setItem(PANE_MODE_STORAGE_KEY, nextMode);
    } catch {
      // 저장하지 못해도 지금 화면의 전환은 그대로 동작합니다.
    }
  }, []);

  return {
    availableModes: isMobileLayout ? PANE_MODES.filter(mode => mode !== 'split') : PANE_MODES,
    changePaneMode,
    paneMode: isMobileLayout && selectedMode === 'split' ? ('edit' as const) : selectedMode,
  };
};
