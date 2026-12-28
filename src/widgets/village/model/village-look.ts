import { wheelFactor } from '@/entities/walker/model/camera-input';

type LookHandlers = {
  /** 한 손가락이나 마우스로 끈 거리(CSS 픽셀)입니다. */
  onDrag: (deltaX: number, deltaY: number) => void;
  /** 1보다 크면 다가갑니다. */
  onZoom: (factor: number) => void;
};

/**
 * 장면을 끌면 둘러보고, 두 손가락을 벌리거나 휠을 굴리면 다가갑니다.
 *
 * @param element 끌 수 있는 캔버스입니다.
 * @param handlers 끌거나 벌릴 때 부를 함수입니다.
 * @returns 듣기를 그치는 함수입니다.
 */
export const listenLook = (element: HTMLElement, { onDrag, onZoom }: LookHandlers) => {
  const pointers = new Map<number, { x: number; y: number }>();
  const controller = new AbortController();
  const { signal } = controller;
  /** 두 손가락 사이의 거리입니다. 두 개가 아니면 0입니다. */
  const measureGap = () => {
    const [first, second] = [...pointers.values()];

    return second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
  };

  element.addEventListener(
    'pointerdown',
    event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      element.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    },
    { signal },
  );
  element.addEventListener(
    'pointermove',
    event => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const gap = measureGap();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) onDrag(event.clientX - previous.x, event.clientY - previous.y);
      else if (gap > 0) onZoom(measureGap() / gap);
    },
    { signal },
  );
  const handleEnd = (event: PointerEvent) => pointers.delete(event.pointerId);
  element.addEventListener('pointerup', handleEnd, { signal });
  element.addEventListener('pointercancel', handleEnd, { signal });
  element.addEventListener('lostpointercapture', handleEnd, { signal });
  element.addEventListener(
    'wheel',
    event => {
      event.preventDefault();
      onZoom(wheelFactor(event, element.clientHeight));
    },
    { passive: false, signal },
  );

  return () => controller.abort();
};
