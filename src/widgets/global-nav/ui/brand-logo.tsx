import React from 'react';
import { css } from 'styled-system/css';

import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

/**
 * 홈으로 가는 링크에 넣는 로고입니다. 포인터가 지나가거나 손가락이 닿은 글자가 톡 튀어 오릅니다.
 *
 * @param label 로고 글자입니다. 보조 기술에는 한 단어로 읽힙니다.
 */
export const BrandLogo = ({ label }: { label: string }) => (
  <>
    <span className={srOnlyClass}>{label}</span>
    <span aria-hidden="true" className={lettersClass}>
      {[...label].map((letter, index) => (
        <span className={letterAreaClass} key={index}>
          <span className={letterClass}>{letter}</span>
        </span>
      ))}
    </span>
  </>
);

const lettersClass = css({
  display: 'inline-flex',
  userSelect: 'none',
});

/* 글자가 올라가도 포인터를 받는 자리는 그대로여서, 아래쪽 끝에서 떨리지 않습니다. */
const letterAreaClass = css({
  py: '2',
  '@media (hover: hover)': { '&:hover > span': { transform: '[translateY(-0.28em)]' } },
  '&:active > span': { transform: '[translateY(-0.28em)]' },
  '&:is(:hover, :active) > span': { transitionDuration: '[90ms]' },
});

const letterClass = css({
  display: 'inline-block',
  transition: '[transform 420ms cubic-bezier(0.34, 1.8, 0.5, 1)]',
  _motionReduce: { transition: '[none]', transform: '[none !important]' },
});
