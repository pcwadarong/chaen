import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { TicketForm } from '@/features/gallery-ticket/ui/ticket-form';
import { Link } from '@/i18n/navigation';
import { PageHeader, PageSection, PageShell } from '@/widgets/page-shell/ui/page-shell';

/**
 * 코드를 받는 로비입니다. 코드로 열린 관의 문만 보여주고, 나머지 관은 존재도 알리지 않습니다.
 */
export const GalleryLobbyPage = ({ hallIds }: { hallIds: GalleryHallId[] }) => {
  const t = useTranslations('Gallery');

  return (
    <PageShell>
      <PageHeader description={t('lobbyDescription')} title={t('lobbyTitle')} />
      {hallIds.length > 0 ? (
        <PageSection title={t('openHalls')}>
          <ul className={doorListClass}>
            {hallIds.map(hallId => (
              <li key={hallId}>
                <Link
                  className={doorClass}
                  data-hall={hallId}
                  href={`/gallery/${hallId}`}
                  prefetch={false}
                >
                  <span className={doorNameClass}>{t(`halls.${hallId}.name`)}</span>
                  <span className={doorDescriptionClass}>{t(`halls.${hallId}.description`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </PageSection>
      ) : null}
      <PageSection title={hallIds.length > 0 ? t('addTicket') : undefined}>
        <TicketForm />
      </PageSection>
    </PageShell>
  );
};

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
  '&[data-hall="portfolio"]': { background: '[#cfdae4]' },
  '&[data-hall="illustration"]': { background: '[#f3e6cb]' },
  '&[data-hall="commission"]': { background: '[#54406b]', color: 'white' },
});

const doorNameClass = css({ fontSize: 'xl', fontWeight: 'bold', lineHeight: 'tight' });

const doorDescriptionClass = css({ fontSize: 'sm' });
