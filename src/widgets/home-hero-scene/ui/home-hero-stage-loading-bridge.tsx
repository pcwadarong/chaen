'use client';

import { useProgress } from '@react-three/drei';
import { useEffect } from 'react';

const readyBridgeTokens = new WeakMap<(isReady: boolean) => void, symbol>();

type HomeHeroStageLoadingProgressBridgeProps = Readonly<{
  onLoadingChange: (isLoading: boolean) => void;
}>;

type HomeHeroStageReadyBridgeProps = Readonly<{
  isReady: boolean;
  onReadyChange: (isReady: boolean) => void;
}>;

/**
 * 첫 로딩 중에는 에셋별 진행률을 표시하지 않아 시작과 끝만 구독합니다.
 */
export const HomeHeroStageLoadingProgressBridge = ({
  onLoadingChange,
}: HomeHeroStageLoadingProgressBridgeProps) => {
  const active = useProgress(state => state.active);

  useEffect(() => {
    onLoadingChange(active);
  }, [active, onLoadingChange]);

  return null;
};

/**
 * Suspense 경계 안팎에서 scene object 준비 완료 여부를 부모 상태로 전달합니다.
 */
export const HomeHeroStageReadyBridge = ({
  isReady,
  onReadyChange,
}: HomeHeroStageReadyBridgeProps) => {
  useEffect(() => {
    const token = Symbol('home-hero-stage-ready-bridge');

    readyBridgeTokens.set(onReadyChange, token);
    onReadyChange(isReady);

    return () => {
      if (readyBridgeTokens.get(onReadyChange) !== token) {
        return;
      }

      readyBridgeTokens.delete(onReadyChange);
      onReadyChange(false);
    };
  }, [isReady, onReadyChange]);

  return null;
};
