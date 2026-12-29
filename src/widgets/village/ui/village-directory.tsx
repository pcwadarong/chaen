import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { SceneModeToggle } from '@/entities/scene/ui/scene-mode-toggle';
import { Link } from '@/i18n/navigation';
import { PLACE_PAGES } from '@/widgets/village/model/village-entrance';
import { VILLAGE_PLACES } from '@/widgets/village/model/village-map';

/**
 * 글로 보는 마을입니다. 건물마다 갈 수 있는 페이지를 모두 담습니다. 3D를 그릴 수 없는 기기에서도 보입니다.
 *
 * @param canToggle 3D로 돌아갈 수 있으면 참입니다. 거짓이면 3D를 못 여는 까닭을 알립니다.
 */
export const VillageDirectory = ({ canToggle = false }: { canToggle?: boolean }) => {
  const t = useTranslations('Village');

  return (
    <nav aria-label={t('name')} className={directoryClass}>
      {canToggle ? (
        <div className={toggleRowClass}>
          <SceneModeToggle href="/" isReading />
        </div>
      ) : (
        <p className={noticeClass}>{t('unavailable')}</p>
      )}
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

const toggleRowClass = css({ display: 'flex', justifyContent: 'flex-end', mb: '6' });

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
