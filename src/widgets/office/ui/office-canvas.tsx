'use client';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import { type OfficeProps, startOffice } from '@/widgets/office/model/playcanvas/start-office';

/** 렌더링 앱은 한 번만 만들고 매 프레임 최신 선택과 화면 상태를 읽습니다. */
export const OfficeCanvas = (props: OfficeProps) => {
  const holder = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<unknown>();
  const visible = useCanvasVisibilityFrameloop(canvas) !== 'never';
  const ref = useRef({ props, visible });
  useLayoutEffect(() => {
    ref.current = { props, visible };
  });
  useEffect(() => {
    const el = document.createElement('canvas');
    el.className = canvasClass;
    el.setAttribute('aria-hidden', 'true');
    holder.current?.append(el);
    setCanvas(el);
    const controller = new AbortController();
    startOffice(
      el,
      controller.signal,
      () => ref.current.props,
      () => ref.current.visible,
    ).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err);
    });
    return () => {
      controller.abort();
      el.remove();
    };
  }, []);
  if (error) throw error;
  return <div ref={holder} className={css({ position: 'absolute', inset: '0' })} />;
};
const canvasClass = css({ width: 'full', height: 'full', display: 'block', touchAction: 'none' });
