import React from 'react';
import { css } from 'styled-system/css';

import { VillageWorld } from '@/widgets/village/ui/village-world';

/** 마을을 페이지처럼 띄웁니다. 홈과 달리 누구나 주소로 때를 고를 수 있습니다. */
export const VillageE2eFixture = () => (
  <main className={pageClass} data-hide-app-frame-footer="true">
    <VillageWorld canPickTime />
  </main>
);

/* 장면이 브라우저 막대 뒤까지 차도록 화면보다 크게 잡습니다. */
const pageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
});
