'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { DayTime } from '@/entities/scene/model/day-time';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import type { prepareVillageShapes } from '@/widgets/village/model/playcanvas/load-village-shapes';
import { startVillage, type VillageProps } from '@/widgets/village/model/playcanvas/start-village';
import type { BenchAction } from '@/widgets/village/model/village-bench';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';
import type { VillageSeason } from '@/widgets/village/model/village-season';
import { villageSound } from '@/widgets/village/model/village-sound';

type VillageCanvasProps = VillageProps & {
  time: DayTime;
  season: VillageSeason;
  takeShapes: () => ReturnType<typeof prepareVillageShapes> | undefined;
  input: WalkInputSource;
  onEntrance: (id: VillagePlaceId | BenchAction | 'guide' | null) => void;
  onReady: () => void;
};

/**
 * PlayCanvas로 그린 마을입니다. 넘기는 함수와 `input`은 바뀌지 않아야 합니다. 바뀌면 마을을 다시 만듭니다.
 */
export const VillageCanvas = (props: VillageCanvasProps) => {
  const { input, onEntrance, onReady, takeShapes, season, time } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<unknown>(null);
  const isVisible = useCanvasVisibilityFrameloop(canvas) !== 'never';
  const isVisibleRef = useRef(isVisible);
  const propsRef = useRef<VillageProps>(props);

  // 방명록이 뜨는 프레임부터 입력과 이동을 멈추되 캔버스는 유지합니다.
  useLayoutEffect(() => {
    propsRef.current = props;
    isVisibleRef.current = isVisible;
  });

  useEffect(() => {
    villageSound.setPresent(isVisible);

    return () => villageSound.setPresent(false);
  }, [isVisible]);

  useEffect(() => {
    // 앱을 지우며 GPU 연결을 끊은 캔버스는 다시 쓸 수 없어, 들어올 때마다 새로 만듭니다.
    const element = document.createElement('canvas');
    const controller = new AbortController();
    element.className = canvasClass;
    element.setAttribute('aria-hidden', 'true');
    containerRef.current?.append(element);
    setCanvas(element);
    villageSound.setTime(time);

    startVillage({
      canvas: element,
      getProps: () => propsRef.current,
      input,
      isVisible: () => isVisibleRef.current,
      onEntrance,
      onReady,
      prepared: takeShapes(),
      signal: controller.signal,
      sound: villageSound,
      season,
      time,
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason);
    });

    return () => {
      controller.abort();
      element.remove();
    };
  }, [input, onEntrance, onReady, takeShapes, season, time]);

  // 그리는 중에 던져야 바깥의 오류 경계가 안내로 바꿉니다.
  if (error) throw error;

  return <div className={containerClass} ref={containerRef} />;
};

const containerClass = css({ position: 'absolute', inset: '0' });

const canvasClass = css({ display: 'block', width: 'full', height: 'full', touchAction: 'none' });
