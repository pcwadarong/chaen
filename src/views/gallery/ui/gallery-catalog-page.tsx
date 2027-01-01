import React from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { GalleryCodeEntry } from '@/features/gallery-ticket/ui/gallery-code-entry';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { GalleryCatalog, type GalleryCatalogKind } from '@/widgets/gallery-room';
import { PageHeader, PageShell } from '@/widgets/page-shell/ui/page-shell';

type GalleryCatalogPageProps = {
  hasOpenHall: boolean;
  /** 전시실의 주소로 열었을 때 처음 보여줄 종류입니다. */
  initialHallId?: GalleryHallId;
  kinds: GalleryCatalogKind[];
};

/**
 * 글로 보는 갤러리입니다. 볼 수 있는 작품을 바로 늘어놓고, 하나도 없으면 제목 옆에 코드 버튼만 둡니다.
 */
export const GalleryCatalogPage = ({
  hasOpenHall,
  initialHallId,
  kinds,
}: GalleryCatalogPageProps) => {
  const t = useTranslations('Gallery');

  if (kinds.length === 0) {
    return (
      <PageShell>
        <PageHeader
          action={<GalleryCodeEntry />}
          description={hasOpenHall ? t('empty') : t('lobbyDescription')}
          title={t('lobbyTitle')}
        />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <h1 className={srOnlyClass}>{t('lobbyTitle')}</h1>
      <div className={catalogClass}>
        <GalleryCatalog initialHallId={initialHallId} kinds={kinds} />
      </div>
    </PageShell>
  );
};

/* 큰 제목이 없어, 제목 자리로 비워 둔 위쪽 여백을 줄입니다. */
const catalogClass = css({ mt: '-8' });
