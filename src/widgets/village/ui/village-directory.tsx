import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { Link } from '@/i18n/navigation';
import { PLACE_LINKS } from '@/widgets/village/model/village-entrance';
import { VILLAGE_PLACES } from '@/widgets/village/model/village-map';

/** 3D를 그릴 수 없는 기기에서 마을 대신 보이는 목록입니다. 건물마다 갈 수 있는 페이지를 모두 담습니다. */
export const VillageDirectory = () => {
  const t = useTranslations('Village');

  return (
    <nav aria-label={t('name')} className={directoryClass}>
      <p className={noticeClass}>{t('unavailable')}</p>
      <ul className={listClass}>
        {VILLAGE_PLACES.flatMap(({ id: placeId }) =>
          PLACE_LINKS[placeId].map(({ href, id }) => (
            <li key={id}>
              <Link
                className={linkClass}
                href={id === 'project' ? '/project' : href}
                prefetch={false}
              >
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

const noticeClass = css({ mb: '6', color: 'muted', wordBreak: 'keep-all' });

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
