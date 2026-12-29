'use client';

import React, { type PointerEvent, useCallback, useEffect, useRef } from 'react';
import { css } from 'styled-system/css';

import { isStickRunning, type StickMove } from '@/entities/walker/model/walk-input';

type WalkStickProps = {
  /** 민 방향과 세기를 알립니다. 손을 떼면 0입니다. 바뀌지 않는 함수여야 합니다. */
  onMove: (move: StickMove) => void;
};

/**
 * 왼쪽 아래에 고정된 조이스틱입니다. 조금 밀면 걷고, 끝까지 밀면 뜁니다.
 * 원이 작아 엄지를 조금만 움직여도 끝에 닿습니다. 키보드로도 걸을 수 있어 보조 기술에는 노출하지 않습니다.
 */
export const WalkStick = ({ onMove }: WalkStickProps) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);

  /** 손잡이를 가운데로 되돌리고 멈춥니다. */
  const letGo = useCallback(() => {
    pointerRef.current = null;
    if (knobRef.current) knobRef.current.style.translate = '';
    if (baseRef.current) baseRef.current.dataset.running = 'false';
    onMove({ x: 0, y: 0 });
  }, [onMove]);

  useEffect(() => {
    // 다른 앱으로 넘어간 동안 뗀 손가락은 알 수 없어, 떠날 때 놓습니다.
    window.addEventListener('blur', letGo);

    return () => {
      window.removeEventListener('blur', letGo);
      letGo();
    };
  }, [letGo]);

  /** 원의 가운데에서 손가락까지를 방향과 세기로 바꿉니다. */
  const steer = ({ clientX, clientY }: PointerEvent) => {
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!base || !knob) return;

    const rect = base.getBoundingClientRect();
    const deltaX = clientX - (rect.left + rect.width / 2);
    const deltaY = clientY - (rect.top + rect.height / 2);
    const travel = Math.max(1, (base.offsetWidth - knob.offsetWidth) / 2);
    // 손가락이 원 밖으로 나가도 세기는 1을 넘지 않습니다.
    const scale = 1 / Math.max(travel, Math.hypot(deltaX, deltaY));
    const move = { x: deltaX * scale, y: -deltaY * scale };
    knob.style.translate = `${move.x * travel}px ${-move.y * travel}px`;
    base.dataset.running = String(isStickRunning(move));
    onMove(move);
  };

  return (
    <div
      aria-hidden="true"
      className={baseClass}
      data-running="false"
      data-testid="walk-stick"
      onLostPointerCapture={event => {
        if (event.pointerId === pointerRef.current) letGo();
      }}
      onPointerDown={event => {
        if (pointerRef.current !== null) return;
        pointerRef.current = event.pointerId;
        // 엄지가 원 밖으로 미끄러져도 계속 걷습니다.
        event.currentTarget.setPointerCapture(event.pointerId);
        steer(event);
      }}
      onPointerMove={event => {
        if (event.pointerId === pointerRef.current) steer(event);
      }}
      ref={baseRef}
    >
      <div className={knobClass} ref={knobRef} />
    </div>
  );
};

/* 터치로 쓰는 기기에서만 보입니다. */
const baseClass = css({
  position: 'absolute',
  left: '[calc(env(safe-area-inset-left) + var(--spacing-7))]',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  display: 'none',
  placeItems: 'center',
  width: '24',
  height: '24',
  borderRadius: 'full',
  borderWidth: '1.5px',
  borderStyle: 'solid',
  borderColor: '[rgb(255 255 255 / 0.7)]',
  backgroundColor: '[rgb(255 255 255 / 0.3)]',
  touchAction: 'none',
  transition: '[background-color 120ms ease-out, border-color 120ms ease-out]',
  // 원을 조금 벗어난 엄지도 받습니다.
  _after: { content: '""', position: 'absolute', inset: '-5', borderRadius: 'full' },
  // 뛰는 중인 것이 손가락 둘레로 보입니다.
  '&[data-running="true"]': {
    borderColor: 'white',
    backgroundColor: '[rgb(255 255 255 / 0.48)]',
  },
  _motionReduce: { transition: '[none]' },
  '@media (any-pointer: coarse)': { display: 'grid' },
});

const knobClass = css({
  width: '11',
  height: '11',
  borderRadius: 'full',
  backgroundColor: '[rgb(255 255 255 / 0.9)]',
  boxShadow: '[0 1px 4px rgb(39 39 42 / 0.24)]',
});
