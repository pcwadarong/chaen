import { css } from 'styled-system/css';

/** 편집 화면의 한 항목입니다. */
export const fieldClass = css({ display: 'grid', gap: '2', minWidth: '0' });

export const fieldLabelClass = css({ fontSize: 'sm', fontWeight: 'semibold' });

export const hintClass = css({ color: 'muted', fontSize: 'sm' });

/** 스위치로 여닫는 한 묶음입니다. 관과 문서가 같은 모양을 씁니다. */
export const hallClass = css({ display: 'grid', gap: '2', minWidth: '0' });

export const hallHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  minHeight: '11',
  fontSize: 'sm',
  '& b': { fontWeight: 'semibold' },
});

export const pushClass = css({ ml: 'auto' });
