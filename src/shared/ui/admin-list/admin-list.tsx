import React, { type ReactNode } from 'react';
import { css, cva, cx } from 'styled-system/css';

type AdminListProps = { children: ReactNode; className?: string; label?: string };

type AdminRowProps = {
  children?: ReactNode;
  className?: string;
  /** 꺼져 있거나 쓸 수 없는 항목입니다. */
  isDimmed?: boolean;
  media?: ReactNode;
  /** 넓은 화면에서만 보이는 덧붙인 정보입니다. */
  meta?: ReactNode;
  title: ReactNode;
};

/**
 * 관리자 화면의 목록입니다. 어느 너비에서도 한 항목이 한 줄을 넘지 않습니다.
 */
export const AdminList = ({ children, className, label }: AdminListProps) => (
  <ul aria-label={label} className={cx(listClass, className)}>
    {children}
  </ul>
);

/**
 * 목록의 한 줄입니다. 제목이 남는 자리를 모두 쓰고, 넘치면 말줄임표로 줄입니다.
 */
export const AdminRow = ({
  children,
  className,
  isDimmed = false,
  media,
  meta,
  title,
}: AdminRowProps) => (
  <li className={cx(rowClass, className)}>
    <span className={mainClass({ isDimmed })}>
      {media}
      <span className={titleClass}>{title}</span>
      {meta ? <span className={metaClass}>{meta}</span> : null}
    </span>
    {children}
  </li>
);

/** 줄의 제목인 링크나 버튼에 입힙니다. */
export const adminRowLinkClass = css({
  display: 'block',
  flex: '1',
  minWidth: '0',
  width: 'full',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  textAlign: 'left',
  textDecoration: 'none',
  fontWeight: 'medium',
  cursor: 'pointer',
  lineHeight: '[2.5rem]',
  transition: '[color 150ms ease]',
  '@media (hover: hover)': { _hover: { color: 'primary' } },
  '&:has([data-pending])': { color: 'muted' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[-2px]' },
});

/** 목록이 비었을 때의 한마디입니다. */
export const adminEmptyClass = css({ m: '0', py: '16', color: 'muted', textAlign: 'center' });

const listClass = css({
  listStyle: 'none',
  m: '0',
  p: '0',
  borderRadius: '2xl',
  border: '[1px solid var(--colors-surface-strong)]',
});

const rowClass = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: '4',
  minHeight: '16',
  pl: '5',
  pr: '3',
  '& + &': { borderTop: '[1px solid var(--colors-surface-muted)]' },
  _mobileLargeDown: { gap: '1', pl: '4', pr: '2' },
});

const mainClass = cva({
  base: {
    flex: '1',
    display: 'flex',
    alignItems: 'center',
    gap: '4',
    minWidth: '0',
    _mobileLargeDown: { gap: '3' },
  },
  variants: { isDimmed: { false: {}, true: { opacity: '0.65' } } },
});

const titleClass = css({
  flex: '1',
  minWidth: '0',
  overflow: 'hidden',
  fontSize: 'sm',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const metaClass = css({
  flex: 'none',
  color: 'muted',
  fontSize: 'sm',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
  _mobileLargeDown: { display: 'none' },
});
