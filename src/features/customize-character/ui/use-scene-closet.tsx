'use client';

import React, { lazy, Suspense, useState } from 'react';

import type { Portrait } from '@/entities/scene/model/portrait';

const Closet = lazy(async () => ({
  default: (await import('@/features/customize-character/ui/character-closet')).CharacterCloset,
}));

/** 편집기를 열 때만 모듈을 받고, 어느 장면에서든 같은 카메라에 확대 상태를 전합니다. */
export const useSceneCloset = (initialOpen = false, inWorld = false) => {
  const createPortrait = (): Portrait => (inWorld ? { live: { yaw: 0, waveAt: -Infinity } } : {});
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
