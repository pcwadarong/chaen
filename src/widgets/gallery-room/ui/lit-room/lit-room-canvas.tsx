'use client';

import React, { type RefObject, useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { resolveDayTime } from '@/entities/scene/model/day-time';
import { sceneTabRowClass } from '@/entities/scene/ui/scene-tab-class';
import type { RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { PropButtons } from '@/entities/walker/ui/room-buttons';
import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import type { MeasureFrame } from '@/widgets/gallery-room/model/frame-rect';
import { startPlaycanvasRoom } from '@/widgets/gallery-room/model/playcanvas/start-playcanvas-room';
import type { RoomControlsProps } from '@/widgets/gallery-room/model/room-controls';
import type { NearbySubject } from '@/widgets/gallery-room/model/room-walk';

type LitRoomCanvasProps = RoomControlsProps & {
  input: WalkInputSource;
  measureFrameRef: RefObject<MeasureFrame | null>;
  onExit: () => void;
  onNearby: (subject: NearbySubject) => void;
  onReady: () => void;
};

/**
 * PlayCanvas로 그린 방입니다. 조명은 엔진이 실시간으로 계산합니다.
 * 보조 기술에는 노출하지 않습니다. 같은 작품을 Lo-fi 목록에서 보고 열 수 있습니다.
 */
export const LitRoomCanvas = (props: LitRoomCanvasProps) => {
  const { input, measureFrameRef, onNearby, onReady, works } = props;
  // 들어올 때 한 번만 고릅니다. 머무는 동안 빛이 바뀌면 방을 다시 만들어야 합니다.
  const [time] = useState(() =>
    resolveDayTime(new Date().getHours(), new URLSearchParams(window.location.search).get('time')),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [plants, setPlants] = useState<readonly RoomProp[]>([]);
  const [error, setError] = useState<unknown>(null);
  const isVisible = useCanvasVisibilityFrameloop(canvas) !== 'never';
  const isVisibleRef = useRef(isVisible);
  const invalidateRef = useRef<(() => void) | null>(null);
  const propsRef = useRef(props);

  useEffect(() => {
    propsRef.current = props;
    isVisibleRef.current = isVisible;
  });

  // 안내와 설정 창은 입력만 바꿉니다. 화면에 보이는 장면이 바뀔 때만 다시 그립니다.
  useEffect(() => {
    if (isVisible) invalidateRef.current?.();
  }, [
    isVisible,
    props.activeIndex,
    props.bleed,
    props.isFigureFocused,
    props.lamps,
    props.reducedMotion,
  ]);

  useEffect(() => {
    // 앱을 지우며 GPU 연결을 끊은 캔버스는 다시 쓸 수 없어, 방마다 새로 만듭니다.
    const element = document.createElement('canvas');
    const controller = new AbortController();
    element.className = canvasClass;
    element.setAttribute('aria-hidden', 'true');
    containerRef.current?.append(element);
    setCanvas(element);

    startPlaycanvasRoom({
      canvas: element,
      getProps: () => propsRef.current,
      input,
      isVisible: () => isVisibleRef.current,
      onNearby,
      onReady,
      onPlants: setPlants,
      signal: controller.signal,
      time,
    }).then(
      ({ invalidate, measureFrame }) => {
        if (controller.signal.aborted) return;
        invalidateRef.current = invalidate;
        measureFrameRef.current = measureFrame;
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) setError(reason);
      },
    );

    return () => {
      controller.abort();
      invalidateRef.current = null;
      measureFrameRef.current = null;
      element.remove();
    };
  }, [input, measureFrameRef, onNearby, onReady, time, works]);

  // 그리는 중에 던져야 바깥의 오류 경계가 글 목록으로 바꿉니다.
  if (error) throw error;

  return (
    <>
      <div className={containerClass} ref={containerRef} />
      {plants.length > 0 && !props.isPaused && props.activeIndex < 0 && !props.isFigureFocused ? (
        <div className={sceneTabRowClass}>
          <PropButtons props={plants} />
        </div>
      ) : null}
    </>
  );
};

const containerClass = css({ position: 'absolute', inset: '0' });

const canvasClass = css({ display: 'block', width: 'full', height: 'full', touchAction: 'none' });
