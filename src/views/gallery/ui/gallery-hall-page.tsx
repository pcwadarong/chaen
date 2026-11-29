import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { buildGalleryHallPath, type GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { Link } from '@/i18n/navigation';
import { GalleryReadingList, GalleryRoom } from '@/widgets/gallery-room';
import { PageHeader, PageShell } from '@/widgets/page-shell/ui/page-shell';

type GalleryHallPageProps = {
  hallId: GalleryHallId;
  isReading: boolean;
  items: GalleryRoomItem[];
  name: string;
};

/**
 * 관 하나의 페이지입니다. 3D 전시실과 글 버전이 같은 작품 목록을 씁니다.
 */
export const GalleryHallPage = ({ hallId, isReading, items, name }: GalleryHallPageProps) => {
  const t = useTranslations('Gallery');
  const pathname = buildGalleryHallPath(hallId);

  if (!isReading) {
    return (
      <main
        className={roomPageClass}
        data-hide-app-frame-footer="true"
        data-page-scroll-mode="independent"
      >
        <GalleryRoom hallId={hallId} items={items} name={name} />
        <header className={roomHeaderClass}>
          <Link className={roomLinkClass} href="/gallery" prefetch={false}>
            {t('backToLobby')}
          </Link>
          <h1 className={roomTitleClass}>{name}</h1>
          <Link
            className={roomLinkClass}
            href={{ pathname, query: { reading: '1' } }}
            prefetch={false}
          >
            {t('showReading')}
          </Link>
        </header>
      </main>
    );
  }

  return (
    <PageShell>
      <PageHeader
        action={
          <Link className={linkClass} href={pathname} prefetch={false}>
            {t('showRoom')}
          </Link>
        }
        meta={
          <Link className={linkClass} href="/gallery" prefetch={false}>
            {t('backToLobby')}
          </Link>
        }
        title={name}
      />
      <GalleryReadingList items={items} />
    </PageShell>
  );
};

/* 모바일은 문서가 스크롤되므로 높이를 직접 정하고, 데스크톱은 앱 프레임의 남은 높이를 채웁니다. */
const roomPageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh - var(--global-nav-height, 5.5rem))]',
  minHeight: '80',
  overflow: 'hidden',
  _desktopUp: { flex: '1', height: 'auto', minHeight: '0' },
});

const roomHeaderClass = css({
  position: 'absolute',
  top: '4',
  insetInline: '4',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  pointerEvents: 'none',
});

const roomTitleClass = css({
  px: '4',
  py: '2',
  borderRadius: 'full',
  background: 'surface',
  fontSize: 'md',
  fontWeight: 'semibold',
  lineHeight: 'tight',
});

const roomLinkClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '11',
  px: '4',
  borderRadius: 'full',
  background: 'surface',
  fontSize: 'sm',
  pointerEvents: 'auto',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const linkClass = css({
  width: 'fit',
  textDecoration: 'underline',
  textUnderlineOffset: '[0.2em]',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});
