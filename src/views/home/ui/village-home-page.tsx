'use client';

import React from 'react';
import { css } from 'styled-system/css';

import { useAuth } from '@/shared/providers';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { VillageWorld } from '@/widgets/village/ui/village-world';

/** 캐릭터로 걸어 다니는 마을로 된 홈입니다. 주소의 `?time=`은 관리자에게만 듣습니다. */
export const VillageHomePage = () => {
  const { isAdmin } = useAuth();

  return (
    <main className={pageClass} data-hide-app-frame-footer="true">
      <h1 className={srOnlyClass}>chaen</h1>
      <VillageWorld canPickTime={isAdmin} />
    </main>
  );
};

/* 3D가 보이는 동안에는 장면이 브라우저 막대 뒤까지 차도록 화면보다 크게 잡습니다. */
const pageClass = css({
  position: 'relative',
  width: 'full',
  '&:has([data-app-immersive])': { height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]' },
});
