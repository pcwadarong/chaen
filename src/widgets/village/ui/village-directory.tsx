import React from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { Link } from '@/i18n/navigation';
import { Button } from '@/shared/ui/button/button';
import { PLACE_PAGES } from '@/widgets/village/model/village-entrance';
import { VILLAGE_PLACES } from '@/widgets/village/model/village-map';

type VillageDirectoryProps = {
  /** 3D를 그릴 수 있는 기기인데 마을을 불러오지 못했으면 참입니다. */
  hasFailed?: boolean;
};

/**
 * 3D를 그릴 수 없을 때 마을을 대신하는 목록입니다. 건물마다 갈 수 있는 페이지를 모두 담습니다.
 * 받지 못한 JS는 브라우저가 실패한 채로 기억할 수 있어, 다시 시도할 때는 페이지를 새로 불러옵니다.
 */
export const VillageDirectory = ({ hasFailed = false }: VillageDirectoryProps) => {
  const t = useTranslations('Village');

  return (
    <nav aria-label={t('name')} className={directoryClass}>
      <div className={noticeClass}>
        <p role={hasFailed ? 'alert' : undefined}>{t(hasFailed ? 'loadError' : 'unavailable')}</p>
        {hasFailed && (
          <Button onClick={() => window.location.reload()} tone="white" variant="ghost">
            {t('retry')}
          </Button>
        )}
      </div>
      <ul className={listClass}>
        {VILLAGE_PLACES.flatMap(({ id: placeId }) =>
          PLACE_PAGES[placeId].map(({ href, id }) => (
            <li key={id}>
              <Link className={linkClass} href={href} prefetch={false}>
                <span className={placeClass}>{t(`places.${placeId}`)}</span>
                {t(`links.${id}`)}
              </Link>
            </li>
          )),
        )}
      </ul>
    </nav>
  );
};

const directoryClass = css({
  width: 'full',
  maxWidth: 'contentWide',
  mx: 'auto',
  px: '4',
  py: '10',
});

const noticeClass = css({
  display: 'grid',
  justifyItems: 'start',
  gap: '4',
  mb: '6',
  color: 'muted',
  wordBreak: 'keep-all',
});

const listClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(min(100%, 15rem), 1fr))]',
  gap: '3',
});

const linkClass = css({
  display: 'grid',
  gap: '1',
  p: '5',
  borderRadius: 'xl',
  border: '[1px solid var(--colors-border)]',
  fontSize: 'lg',
  fontWeight: 'semibold',
  _hover: { borderColor: 'primary' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const placeClass = css({ color: 'muted', fontSize: 'sm', fontWeight: 'normal' });
