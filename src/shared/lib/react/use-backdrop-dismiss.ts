import { type MouseEvent, type PointerEvent, useRef, useState } from 'react';

import { createTapTracker } from '@/shared/lib/dom/tap';

/**
 * 배경에서 시작하고 끝난 짧은 탭만 닫기로 처리합니다.
 * 안쪽에서 포인터를 캡처해도 시작점을 알도록 캡처 단계에서 판별하고,
 * 창 뒤의 물건이 같은 클릭을 받지 않도록 실제 닫기는 클릭까지 기다립니다.
 */
export const useBackdropDismiss = (onClose: () => void) => {
  const [tap] = useState(createTapTracker);
  const tapped = useRef(false);

  return {
    onPointerDownCapture: (event: PointerEvent) => {
      tapped.current = false;
      if (event.target === event.currentTarget) tap.down(event);
      else tap.cancel();
    },
    onPointerMoveCapture: tap.move,
    onPointerCancelCapture: tap.cancel,
    onPointerUpCapture: (event: PointerEvent) => {
      if (!tap.up(event) || event.target !== event.currentTarget) return;
      // 터치 캡처 중에도 손을 뗀 위치가 실제로 배경인지 확인합니다.
      const { ownerDocument } = event.currentTarget;
      tapped.current =
        !ownerDocument.elementFromPoint ||
        ownerDocument.elementFromPoint(event.clientX, event.clientY) === event.currentTarget;
    },
    onClick: (event: MouseEvent) => {
      // 보조 기기가 포인터 없이 전달한 클릭도 허용합니다.
      const dismiss = tapped.current || event.detail === 0;
      tapped.current = false;
      if (dismiss && event.target === event.currentTarget) onClose();
    },
  };
};
