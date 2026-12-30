import { useCallback, useState } from 'react';

import type { ToastItem } from '@/shared/ui/toast/toast';

export type PushToast = (message: string, tone: ToastItem['tone']) => void;

/**
 * `ToastViewport`에 넘길 알림을 관리합니다.
 * 새 알림은 이전 알림을 대신합니다. 다시 해서 성공했는데 앞선 실패가 옆에 남아 있지 않게 합니다.
 *
 * @returns 알림 목록과, 알림을 띄우고 닫는 함수
 */
export const useToasts = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast: PushToast = useCallback((message, tone) => {
    setToasts([
      { id: `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`, message, tone },
    ]);
  }, []);
  const closeToast = useCallback((id: string) => {
    setToasts(previous => previous.filter(item => item.id !== id));
  }, []);

  return { closeToast, pushToast, toasts };
};
