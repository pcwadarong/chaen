import React, { type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cva, cx } from 'styled-system/css';

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
  tone?: 'danger' | 'ghost' | 'primary';
};

/**
 * 아이콘과 이름을 함께 보여주는 버튼입니다.
 * 링크나 팝오버처럼 버튼이 아닌 요소에는 `actionButtonClass`만 입힙니다.
 */
export const ActionButton = ({
  children,
  className,
  icon,
  tone = 'ghost',
  ...props
}: ActionButtonProps) => (
  <button type="button" {...props} className={cx(actionButtonClass({ tone }), className)}>
    {icon}
    {children}
  </button>
);

export const actionButtonClass = cva({
  base: {
    position: 'relative',
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '1.5',
    borderRadius: 'full',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    fontSize: 'sm',
    fontWeight: 'medium',
    whiteSpace: 'nowrap',
    textDecoration: 'none',
    cursor: 'pointer',
    touchAction: 'manipulation',
    transition: '[background-color 150ms ease, color 150ms ease, transform 120ms ease-out]',
    // 팝오버는 공용 버튼을 거쳐 그려져, 그 버튼의 높이와 이름 상자의 간격을 맞춥니다.
    '&& > span': { gap: '1.5' },
    '&&': { minHeight: '10', pl: '3', pr: '4' },
    _mobileLargeDown: { '&&': { pl: '2', pr: '2.5' } },
    '& svg': { flex: 'none', width: '[1.125rem]', height: '[1.125rem]' },
    // 아이콘마다 획 굵기가 달라, 나란히 놓였을 때 무게가 같아 보이게 맞춥니다.
    '& svg [stroke]': { strokeWidth: '[1.75]' },
    _active: { transform: 'scale(0.97)' },
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
    _disabled: { opacity: '0.4', cursor: 'not-allowed', transform: 'none' },
    _motionReduce: { transition: '[none]' },
  },
  variants: {
    tone: {
      danger: {
        color: 'text',
        '@media (hover: hover)': { '&&:hover': { color: 'error', background: 'surfaceMuted' } },
      },
      ghost: {
        color: 'text',
        '@media (hover: hover)': { '&&:hover': { color: 'text', background: 'surfaceMuted' } },
      },
      // 흰 글자가 4.5:1 대비를 넘도록 밝은 화면에서는 한 단계 진한 파랑을 씁니다.
      primary: {
        '&&': {
          background: { base: 'blue.600', _dark: 'primary' },
          color: 'primaryContrast',
        },
        '@media (hover: hover)': {
          '&&:hover': { background: { base: 'blue.700', _dark: 'blue.200' } },
        },
      },
    },
  },
  defaultVariants: { tone: 'ghost' },
});
