import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';

/**
 * 작품의 기간, 재료, 분류, 의뢰처와 설명입니다. 비어 있는 항목은 그리지 않습니다.
 */
export const GalleryArtworkDetails = ({ item }: { item: GalleryRoomItem }) => {
  const t = useTranslations('Gallery');
  const rows = (['period', 'category', 'medium', 'client'] as const).filter(key => item[key]);

  return (
    <>
      {rows.length > 0 ? (
        <dl className={listClass}>
          {rows.map(key => (
            <React.Fragment key={key}>
              <dt className={termClass}>{t(key)}</dt>
              <dd>{item[key]}</dd>
            </React.Fragment>
          ))}
        </dl>
      ) : null}
      {item.description ? <p className={descriptionClass}>{item.description}</p> : null}
    </>
  );
};

const listClass = css({
  display: 'grid',
  gridTemplateColumns: '[auto 1fr]',
  columnGap: '4',
  rowGap: '1',
  fontSize: 'sm',
});

const termClass = css({ color: 'muted' });

const descriptionClass = css({
  whiteSpace: 'pre-line',
  overflowWrap: 'anywhere',
  lineHeight: 'relaxed',
});
