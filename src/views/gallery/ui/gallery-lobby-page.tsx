import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { buildGalleryHallPath } from '@/entities/gallery/model/halls';
import { TicketForm } from '@/features/gallery-ticket/ui/ticket-form';
import { Link } from '@/i18n/navigation';
import { GalleryLobby, type GalleryLobbyHall } from '@/widgets/gallery-room';
import { PageHeader, PageSection, PageShell } from '@/widgets/page-shell/ui/page-shell';

type GalleryLobbyPageProps = {
  halls: GalleryLobbyHall[];
  isReading: boolean;
};

/**
 * 코드를 받는 로비입니다. 3D 로비는 모든 관의 문을 보여주고, 글 버전은 코드로 열린 관만 보여줍니다.
 */
export const GalleryLobbyPage = ({ halls, isReading }: GalleryLobbyPageProps) => {
  const t = useTranslations('Gallery');
  const openHalls = halls.filter(({ access }) => access === 'open');

  if (!isReading) {
    return (
      <main
        className={lobbyPageClass}
        data-hide-app-frame-footer="true"
        data-page-scroll-mode="independent"
      >
        <GalleryLobby halls={halls} />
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
      {openHalls.length > 0 ? (
        <PageSection title={t('openHalls')}>
          <ul className={doorListClass}>
            {openHalls.map(({ hallId, name }) => (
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
      <PageSection title={openHalls.length > 0 ? t('addTicket') : undefined}>
        <TicketForm />
      </PageSection>
    </PageShell>
  );
};

/* 모바일은 문서가 스크롤되므로 높이를 직접 정하고, 데스크톱은 앱 프레임의 남은 높이를 채웁니다. */
const lobbyPageClass = css({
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
