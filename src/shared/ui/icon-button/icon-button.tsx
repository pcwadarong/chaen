'use client';

import React, { type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';
import { css, cva, cx } from 'styled-system/css';

import { AppLink } from '@/shared/ui/app-link/app-link';
import { LinkPendingIcon } from '@/shared/ui/link-pending/link-pending';
import { Tooltip } from '@/shared/ui/tooltip/tooltip';

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  children: ReactNode;
  label: string;
  ref?: Ref<HTMLButtonElement>;
  size?: 'md' | 'sm';
  tone?: 'ghost' | 'overlay' | 'primary';
};

/**
 * 글자 대신 아이콘만 있는 버튼입니다. 이름은 툴팁과 스크린 리더로 알려줍니다.
 */
export const IconButton = ({
  children,
  className,
  label,
  size = 'md',
  tone = 'ghost',
  ...props
}: IconButtonProps) => (
  <Tooltip
    content={label}
    openOnFocus={false}
    portalClassName={tooltipClass}
    preferredPlacement="auto"
  >
    <button
      type="button"
      {...props}
      aria-label={label}
      className={cx(iconButtonClass({ size, tone }), className)}
    >
      {children}
    </button>
  </Tooltip>
);

/** 손가락으로 누르면 올려둔 것으로 남아, 툴팁이 사라지지 않고 화면을 가립니다. */
const tooltipClass = css({ '@media (hover: none)': { display: 'none' } });

type IconLinkProps = {
  children: ReactNode;
  href: string;
  label: string;
  size?: 'md' | 'sm';
};

/**
 * 글자 대신 아이콘만 있는 링크입니다. 누르면 화면이 뜰 때까지 아이콘이 돌아가는 표시로 바뀝니다.
 */
export const IconLink = ({ children, href, label, size = 'md' }: IconLinkProps) => (
  <Tooltip
    content={label}
    openOnFocus={false}
    portalClassName={tooltipClass}
    preferredPlacement="auto"
  >
    {/* 줄마다 있는 링크라, 보이는 만큼 모두 미리 요청하지 않습니다. */}
    <AppLink
      aria-label={label}
      className={iconButtonClass({ size, tone: 'ghost' })}
      href={href}
      prefetch={false}
    >
      <LinkPendingIcon href={href}>{children}</LinkPendingIcon>
    </AppLink>
  </Tooltip>
);

export const iconButtonClass = cva({
  base: {
    position: 'relative',
    flex: 'none',
    display: 'inline-grid',
    placeItems: 'center',
    borderRadius: 'full',
    cursor: 'pointer',
    touchAction: 'manipulation',
    // 팝오버는 공용 버튼을 거쳐 그려져, 그 버튼의 최소 높이와 여백을 지웁니다.
    '&&': { minHeight: '0', p: '0' },
    '& svg:not([data-small])': { width: '[18px]', height: '[18px]' },
    transition: '[background-color 150ms ease, color 150ms ease, transform 120ms ease-out]',
    _active: { transform: 'scale(0.95)' },
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
    _disabled: { opacity: '0.4', cursor: 'not-allowed', transform: 'none' },
  },
  variants: {
    size: {
      md: { width: '10', height: '10' },
      // 보이는 크기는 작아도 손가락으로 누를 수 있는 넓이를 확보합니다.
      sm: {
        width: '8',
        height: '8',
        _before: {
          content: '""',
          position: 'absolute',
          inset: '[-2px]',
          _mobileLargeDown: { inset: '[-6px]' },
        },
      },
    },
    tone: {
      ghost: {
        '&&&': { color: 'text' },
        '@media (hover: hover)': { _hover: { background: 'surfaceMuted' } },
      },
      overlay: {
        '&&&': { color: 'white' },
        '@media (hover: hover)': { _hover: { background: '[rgb(255 255 255 / 0.22)]' } },
      },
      primary: { background: 'primary', color: 'primaryContrast' },
    },
  },
});
