import { css } from 'styled-system/css';

import { VillageWorld } from '@/widgets/village/ui/village-world';

/** 직접 연 주소에서도 마을에서 들어갔을 때와 똑같은 장면을 사용합니다. */
export const CharacterPage = () => (
  <main
    data-hide-app-frame-footer="true"
    className={css({
      position: 'relative',
      width: 'full',
      height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
    })}
  >
    <VillageWorld canPickTime={false} initialCloset />
  </main>
);
