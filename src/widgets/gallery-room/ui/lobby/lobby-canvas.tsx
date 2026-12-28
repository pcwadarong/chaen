'use client';

import React, { useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { resolveDayTime } from '@/entities/scene/model/day-time';
import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import { type LobbyProps, startLobby } from '@/widgets/gallery-room/model/playcanvas/start-lobby';

export type LobbyCanvasProps = LobbyProps & { onReady: () => void };

/**
 * PlayCanvas로 그린 로비입니다. 보조 기술에는 노출하지 않습니다. 같은 동작을 하는 링크와 버튼이 바깥에 있습니다.
 */
export const LobbyCanvas = (props: LobbyCanvasProps) => {
  const { accessOf, nameOf, onReady } = props;
  // 들어올 때 한 번만 고릅니다. 머무는 동안 빛이 바뀌면 로비를 다시 만들어야 합니다.
  const [time] = useState(() =>
    resolveDayTime(new Date().getHours(), new URLSearchParams(window.location.search).get('time')),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<unknown>(null);
  const isVisible = useCanvasVisibilityFrameloop(canvas) !== 'never';
  const isVisibleRef = useRef(isVisible);
  const invalidateRef = useRef<(() => void) | null>(null);
  const propsRef = useRef(props);

  useEffect(() => {
    propsRef.current = props;
    isVisibleRef.current = isVisible;
    // 고른 것이나 보이는지가 바뀌면 멈춰 있던 로비를 다시 그립니다.
    invalidateRef.current?.();
  });

  useEffect(() => {
    // 앱을 지우며 GPU 연결을 끊은 캔버스는 다시 쓸 수 없어, 열 때마다 새로 만듭니다.
    const element = document.createElement('canvas');
    const controller = new AbortController();
    element.className = canvasClass;
    element.setAttribute('aria-hidden', 'true');
    containerRef.current?.append(element);
    setCanvas(element);

    startLobby({
      canvas: element,
      getProps: () => propsRef.current,
      isVisible: () => isVisibleRef.current,
      onReady,
      signal: controller.signal,
      time,
    }).then(
      ({ invalidate }) => {
        if (!controller.signal.aborted) invalidateRef.current = invalidate;
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) setError(reason);
      },
    );

    return () => {
      controller.abort();
      invalidateRef.current = null;
      element.remove();
    };
    // 문의 상태나 이름이 바뀌면 이름판과 줄이 달라져 로비를 다시 만듭니다.
  }, [accessOf, nameOf, onReady, time]);

  // 그리는 중에 던져야 바깥의 오류 경계가 링크와 폼으로 바꿉니다.
  if (error) throw error;

  return <div className={containerClass} ref={containerRef} />;
};

const containerClass = css({ position: 'absolute', inset: '0' });

const canvasClass = css({ display: 'block', width: 'full', height: 'full', touchAction: 'none' });
