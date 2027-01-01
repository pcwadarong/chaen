'use client';

import React, { lazy, Suspense, useState } from 'react';

import type { Portrait } from '@/entities/scene/model/portrait';

const Closet = lazy(async () => ({
  default: (await import('@/features/customize-character/ui/character-closet')).CharacterCloset,
}));

/** 편집기를 다시 열면 직전에 돌려 본 방향과 손 인사를 초기화합니다. */
const createPortrait = (): Portrait => ({ live: { yaw: 0, waveAt: -Infinity } });

/** 직접 들어온 꾸미기 주소에서도 마을이나 실내에서 쓰는 캐릭터와 카메라를 그대로 사용합니다. */
export const useSceneCloset = (initialOpen = false) => {
  const [portrait, setPortrait] = useState<Portrait | undefined>(() =>
    initialOpen ? createPortrait() : undefined,
  );
  return {
    portrait,
    open: () => setPortrait(createPortrait()),
    editor: portrait ? (
      <Suspense fallback={null}>
        <Closet
          portrait={portrait}
          standalone={initialOpen}
          onClose={() => setPortrait(undefined)}
        />
      </Suspense>
    ) : null,
  };
};
