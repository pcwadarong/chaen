import React from 'react';
import { css } from 'styled-system/css';

type NearbyPromptProps = {
  /** 버튼에 적을 동작입니다. */
  action: string;
  onView: () => void;
  /** 앞에 있는 것의 이름입니다. */
  title: string;
};

/**
 * 그림 앞에 서면 나타나는 버튼입니다. 누르거나 E, Enter 키로 다가갑니다. 키는 방이 듣습니다.
 */
export const NearbyPrompt = ({ action, onView, title }: NearbyPromptProps) => (
  <button className={promptClass} onClick={onView} type="button">
    <span className={titleClass}>{title}</span>
    <span className={actionClass}>
      <kbd aria-hidden="true" className={keyClass}>
        E
      </kbd>
      {action}
    </span>
  </button>
);

const promptClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '3',
  maxWidth: 'full',
  p: '2',
  pl: '5',
  borderRadius: '2xl',
  backgroundColor: '[rgb(20 21 26 / 0.72)]',
  color: 'white',
  fontSize: 'sm',
  fontWeight: 'semibold',
  pointerEvents: 'auto',
  opacity: '1',
  translate: '[0 0]',
  transition: '[opacity 200ms ease-out, translate 200ms cubic-bezier(0.23, 1, 0.32, 1)]',
  '@starting-style': { opacity: '0', translate: '[0 8px]' },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});

const titleClass = css({
  minWidth: '0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const actionClass = css({
  display: 'inline-flex',
  flexShrink: '0',
  alignItems: 'center',
  gap: '2',
  minHeight: '11',
  px: '4',
  borderRadius: 'xl',
  backgroundColor: 'white',
  color: 'zinc.900',
  whiteSpace: 'nowrap',
});

const keyClass = css({
  px: '1.5',
  borderRadius: 'sm',
  backgroundColor: 'zinc.200',
  fontFamily: '[inherit]',
  fontSize: 'xs',
  // 키보드 없이 쓰는 기기입니다.
  '@media (pointer: coarse)': { display: 'none' },
});
