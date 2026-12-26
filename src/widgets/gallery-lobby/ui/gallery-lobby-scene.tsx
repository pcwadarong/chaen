'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { buildGalleryHallPath } from '@/entities/gallery/model/halls';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { useRouter } from '@/i18n/navigation';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import type { LobbyHall } from '@/widgets/gallery-lobby/ui/gallery-lobby-canvas';

const GalleryLobbyCanvas = dynamic(
  () =>
    import('@/widgets/gallery-lobby/ui/gallery-lobby-canvas').then(
      module => module.GalleryLobbyCanvas,
    ),
  { ssr: false },
);

/**
 * 갤러리 거리를 배경으로 그립니다. WebGL을 쓸 수 없어도 위에 놓인 폼과 링크는 그대로 쓸 수 있습니다.
 */
export const GalleryLobbyScene = ({ halls }: { halls: LobbyHall[] }) => {
  const t = useTranslations('Gallery');
  const router = useRouter();
  const isWebglAvailable = useSceneWebglAvailability();
  const reducedMotion = usePrefersReducedMotion();
  const bleed = useSceneBleed();

  return (
    <div className={sceneClass} data-app-immersive="">
      {isWebglAvailable ? (
        <GalleryLobbyCanvas
          bleed={bleed}
          boothText={t('boothSign')}
          halls={halls}
          key={halls.map(({ hallId }) => hallId).join()}
          onEnter={hallId => router.push(buildGalleryHallPath(hallId))}
          reducedMotion={reducedMotion}
        />
      ) : null}
    </div>
  );
};

/* 장면을 불러오는 동안에도 글자가 읽히도록 하늘색을 먼저 깝니다. */
const sceneClass = css({
  position: 'absolute',
  inset: '0',
  touchAction: 'none',
  background: '[linear-gradient(#28336b, #5d5c9e 45%, #c98aa6)]',
});
