import { useEffect, useState } from 'react';

import { defaultLook, type Look, openLook, saveLook } from '@/entities/character/model/closet';

/** 현재 기록에서 다시 편집하면 이후 기록을 버립니다. 저장된 조합은 실행 취소와 별도로 보관합니다. */
export const useCloset = () => {
  const [history, setHistory] = useState<Look[]>([defaultLook]);
  const [cursor, setCursor] = useState(0);
  const [saved, setSaved] = useState<Look>();
  const [saveFailed, setSaveFailed] = useState(false);
  const look = history[cursor];
  useEffect(() => {
    const initial = openLook();
    setHistory([initial]);
    setSaved(initial);
  }, []);
  const dirty = !!saved && JSON.stringify(look) !== JSON.stringify(saved);
  return {
    look,
    dirty,
    saveFailed,
    ready: !!saved,
    canUndo: cursor > 0,
    canRedo: cursor < history.length - 1,
    step: (amount: number) => {
      setSaveFailed(false);
      setCursor(cursor + amount);
    },
    change: (next: Look) => {
      if (JSON.stringify(next) === JSON.stringify(look)) return;
      const updated = [...history.slice(0, cursor + 1), next].slice(-50);
      setSaveFailed(false);
      setHistory(updated);
      setCursor(updated.length - 1);
    },
    /** 저장에 실패하면 편집기를 닫지 않고 같은 조합으로 다시 시도할 수 있게 합니다. */
    save: () => {
      const success = saveLook(look);
      setSaveFailed(!success);
      return success;
    },
  };
};
