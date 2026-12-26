import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { buildGalleryHallPath, type GalleryHallId } from '@/entities/gallery/model/halls';
import { TicketForm } from '@/features/gallery-ticket/ui/ticket-form';
import { Link } from '@/i18n/navigation';
import { GalleryLobbyScene } from '@/widgets/gallery-lobby';
import { PageHeader, PageSection, PageShell } from '@/widgets/page-shell/ui/page-shell';

type GalleryLobbyPageProps = {
  halls: { hallId: GalleryHallId; name: string }[];
  isReading: boolean;
};

/**
 * 코드를 받는 로비입니다. 코드로 열린 관만 보여주고, 글 버전과 3D 거리가 같은 폼과 링크를 씁니다.
 */
export const GalleryLobbyPage = ({ halls, isReading }: GalleryLobbyPageProps) => {
  const t = useTranslations('Gallery');

  if (!isReading) {
    return (
      <main
        className={streetPageClass}
        data-hide-app-frame-footer="true"
        data-page-scroll-mode="independent"
      >
        <GalleryLobbyScene halls={halls} />
        <header className={streetHeaderClass}>
          <h1 className={streetTitleClass}>{t('lobbyTitle')}</h1>
          <Link
            className={streetLinkClass}
            href={{ pathname: '/gallery', query: { reading: '1' } }}
            prefetch={false}
          >
            {t('showReading')}
          </Link>
        </header>
        <div className={counterClass}>
          {halls.length > 0 ? (
            <>
              <nav aria-label={t('openHalls')} className={shopLinksClass}>
                {halls.map(({ hallId, name }) => (
                  <Link
                    className={streetLinkClass}
                    data-hall={hallId}
                    href={buildGalleryHallPath(hallId)}
                    key={hallId}
                    prefetch={false}
                  >
                    {name}
                  </Link>
                ))}
              </nav>
              <details className={anotherTicketClass}>
                <summary className={streetLinkClass}>{t('addTicket')}</summary>
                <TicketForm className={ticketClass} />
              </details>
            </>
          ) : (
            <TicketForm className={ticketClass} />
          )}
        </div>
      </main>
    );
  }

  return (
    <PageShell>
      <PageHeader
        action={
          <Link className={modeLinkClass} href="/gallery" prefetch={false}>
            {t('showRoom')}
          </Link>
        }
        description={t('lobbyDescription')}
        title={t('lobbyTitle')}
      />
      {halls.length > 0 ? (
        <PageSection title={t('openHalls')}>
          <ul className={doorListClass}>
            {halls.map(({ hallId, name }) => (
              <li key={hallId}>
                <Link
                  className={doorClass}
                  data-hall={hallId}
                  href={{ pathname: buildGalleryHallPath(hallId), query: { reading: '1' } }}
                  prefetch={false}
                >
                  <span className={doorNameClass}>{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </PageSection>
      ) : null}
      <PageSection title={halls.length > 0 ? t('addTicket') : undefined}>
        <TicketForm />
      </PageSection>
    </PageShell>
  );
};

/* 모바일은 문서가 스크롤되므로 높이를 직접 정하고, 데스크톱은 앱 프레임의 남은 높이를 채웁니다. */
const streetPageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh - var(--global-nav-height, 5.5rem))]',
  minHeight: '96',
  overflow: 'hidden',
  _desktopUp: { flex: '1', height: 'auto', minHeight: '0' },
  // 3D가 보이는 동안에는 메뉴 아래와 브라우저 막대 뒤까지 채웁니다(`useSceneBleed`).
  '&:has([data-app-immersive])': {
    flex: 'none',
    height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
  },
});

const streetHeaderClass = css({
  position: 'absolute',
  top: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem) + var(--spacing-2))]',
  // 거리 장면은 화면 끝까지 채우고, 위에 얹은 글자와 버튼만 노치를 비킵니다.
  left: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  right: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  pointerEvents: 'none',
});

const streetTitleClass = css({
  px: '4',
  py: '2',
  borderRadius: 'full',
  background: 'surface',
  fontSize: 'md',
  fontWeight: 'semibold',
  lineHeight: 'tight',
});

const streetLinkClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '11',
  px: '4',
  borderRadius: 'full',
  background: 'surface',
  fontSize: 'sm',
  cursor: 'pointer',
  pointerEvents: 'auto',
  listStyle: 'none',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const counterClass = css({
  position: 'absolute',
  left: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  right: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1rem, env(safe-area-inset-bottom)))]',
  display: 'grid',
  justifyItems: 'center',
  gap: '3',
  pointerEvents: 'none',
});

const shopLinksClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: '2',
});

/* 펼친 폼이 위로 자라게 하여, 펼쳐도 버튼이 화면 아래에 그대로 있습니다. */
const anotherTicketClass = css({
  display: 'flex',
  flexDirection: 'column-reverse',
  alignItems: 'center',
  width: 'full',
});

const ticketClass = css({ pointerEvents: 'auto', background: 'surface', mb: '3' });

const modeLinkClass = css({
  textDecoration: 'underline',
  textUnderlineOffset: '[0.2em]',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const doorListClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(min(100%, 15rem), 1fr))]',
  gap: '4',
  mb: '10',
});

/* 위가 둥근 문 모양입니다. 색은 3D 전시실의 벽 색과 맞춥니다. */
const doorClass = css({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'flex-end',
  gap: '2',
  minHeight: '64',
  p: '6',
  borderTopRadius: '[7.5rem]',
  borderBottomRadius: 'lg',
  color: 'zinc.900',
  transition: 'common',
  _hover: { translate: '[0 -0.25rem]', boxShadow: 'floating' },
  _focusVisible: { outline: '[3px solid var(--colors-primary)]', outlineOffset: '[3px]' },
  _motionReduce: { transition: '[none]', _hover: { translate: '[none]' } },
  '&[data-hall="photo"]': { background: '[#cfd3b4]' },
  '&[data-hall="portfolio"]': { background: '[#cfdae4]' },
  '&[data-hall="illustration"]': { background: '[#f3e6cb]' },
  '&[data-hall="commission"]': { background: '[#54406b]', color: 'white' },
});

const doorNameClass = css({ fontSize: 'xl', fontWeight: 'bold', lineHeight: 'tight' });
