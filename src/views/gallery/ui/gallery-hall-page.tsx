import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { Link } from '@/i18n/navigation';
import { GalleryReadingList, GalleryRoom } from '@/widgets/gallery-room';
import { PageHeader, PageShell } from '@/widgets/page-shell/ui/page-shell';

type GalleryHallPageProps = {
  hallId: GalleryHallId;
  isReading: boolean;
  items: GalleryRoomItem[];
};

/**
 * 관 하나의 페이지입니다. 3D 전시실과 글 버전이 같은 작품 목록을 씁니다.
 */
export const GalleryHallPage = ({ hallId, isReading, items }: GalleryHallPageProps) => {
  const t = useTranslations('Gallery');
  const pathname = `/gallery/${hallId}`;

  return (
    <PageShell>
      <PageHeader
        action={
          <Link
            className={linkClass}
            href={isReading ? pathname : { pathname, query: { reading: '1' } }}
            prefetch={false}
          >
            {t(isReading ? 'showRoom' : 'showReading')}
          </Link>
        }
        description={t(`halls.${hallId}.description`)}
        meta={
          <Link className={linkClass} href="/gallery" prefetch={false}>
            {t('backToLobby')}
          </Link>
        }
        title={t(`halls.${hallId}.name`)}
      />
      {isReading ? (
        <GalleryReadingList items={items} />
      ) : (
        <GalleryRoom hallId={hallId} items={items} />
      )}
    </PageShell>
  );
};

const linkClass = css({
  width: 'fit',
  textDecoration: 'underline',
  textUnderlineOffset: '[0.2em]',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});
