'use client';

import React, { lazy, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { css } from 'styled-system/css';

import { useAuth } from '@/shared/providers';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { VillageIntro } from '@/widgets/village/ui/village-intro';
import { VillageWorld } from '@/widgets/village/ui/village-world';

// 게시판을 실제로 열었을 때만 방명록과 작성 폼을 받습니다.
const Guestbook = lazy(async () => ({
  default: (await import('@/widgets/guestbook')).GuestbookCorkBoard,
}));

/**
 * 캐릭터로 걸어 다니는 마을로 된 홈입니다. 미리보기와 관리자 화면에서만 주소의 `time`과 `season`으로 시간대와 계절을 고릅니다.
 * `?reading=1`이면 3D를 받지 않고 소개와 마을 그림을 보여줍니다.
 */
export const VillageHomePage = ({ isPreview = false }: { isPreview?: boolean }) => {
  const { isAdmin } = useAuth();
  const isReading = useSearchParams()[0].get('reading') === '1';
  const [coverFrom, setCoverFrom] = useState<number>();

  // 그림을 눌러 들어갈 때만 씁니다. 글로 돌아오면 비워, 토글로 들어갈 때 그림이 다시 커지지 않습니다.
  useEffect(() => {
    if (isReading) setCoverFrom(undefined);
  }, [isReading]);

  return (
    <main className={pageClass} data-hide-app-frame-footer="true">
      {isReading ? (
        <VillageIntro onEnter={setCoverFrom} />
      ) : (
        <>
          <h1 className={srOnlyClass}>chaen</h1>
          <VillageWorld
            canPickTime={isPreview || isAdmin}
            coverFrom={coverFrom}
            guestbook={<Guestbook />}
          />
        </>
      )}
    </main>
  );
};

/* 3D가 보이는 동안에는 장면이 브라우저 막대 뒤까지 차도록 화면보다 크게 잡습니다. */
const pageClass = css({
  position: 'relative',
  width: 'full',
  '&:has([data-app-immersive])': { height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]' },
});
