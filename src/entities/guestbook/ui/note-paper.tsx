import React, { createContext, type ReactNode } from 'react';
import { css, cva, cx } from 'styled-system/css';

const PAPERS = ['#fffdf6', '#d5e8ee', '#f6e3b8', '#f3d9d2', '#dfe8cf'];
const PINS = ['#e0a63c', '#c75f86', '#c9803f'];
const PETALS = [0, 60, 120, 180, 240, 300];

/** 넘기거나 크게 봐도 같은 쪽지로 보이도록, 종이와 꽃 핀의 색을 글의 id로 정합니다. */
const pickLook = (id: string) => {
  let sum = 0;
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;

  return { paper: PAPERS[sum % PAPERS.length], pin: PINS[(sum >>> 4) % PINS.length] };
};

type NotePaperProps = {
  children: ReactNode;
  className?: string;
  /** 종이와 핀의 색을 정하는 값입니다. */
  id: string;
};

/** 꽃 핀으로 꽂아 둔 종이 한 장입니다. 게시판이 늘 밝은 종이라, 어두운 테마에서도 밝은 색을 씁니다. */
export const NotePaper = ({ children, className, id }: NotePaperProps) => {
  const { paper, pin } = pickLook(id);

  return (
    <div className={cx(paperClass, className)} style={{ backgroundColor: paper }}>
      <svg aria-hidden="true" className={pinClass} viewBox="-15 -15 30 30">
        {PETALS.map(angle => (
          <circle cy="-8" fill={pin} key={angle} r="5.2" transform={`rotate(${angle})`} />
        ))}
        <circle fill="#8a5a24" r="4.6" />
      </svg>
      {children}
    </div>
  );
};

/** 글씨체가 늦어 기본 글꼴로 연 게시판이면 거짓입니다. 게시판과 크게 연 쪽지, 쓰는 쪽지가 함께 따릅니다. */
export const HandwritingContext = createContext(true);

/**
 * 쪽지에 적는 손글씨입니다. 글에 맞는 글씨체는 `pickHandwriting`으로 고릅니다.
 * 일본어 화면은 `globals.css`의 `:lang(ja)`가 요소마다 글꼴을 덮어, 안쪽까지 `!important`로 정합니다.
 * 같은 크기로 두면 일본어와 프랑스어가 한글보다 커 보여, 글씨체마다 비율(`--hand`)로 맞춥니다.
 */
export const handwritingClass = cva({
  base: { lineHeight: '[1.3]' },
  variants: {
    script: {
      fr: {
        '--hand': '0.8',
        '&, & *': { fontFamily: '[Chaen Hand FR, var(--fonts-sans) !important]' },
        '&, & p': { wordBreak: 'keep-all' },
      },
      ja: {
        '--hand': '0.84',
        '&, & *': { fontFamily: '[Chaen Hand JA, var(--fonts-sans-ja) !important]' },
      },
      ko: {
        '--hand': '0.86',
        // 글자마다 옆이 넉넉한 글씨체라 조금 당겨 적습니다.
        letterSpacing: '[-0.04em]',
        '&, & *': { fontFamily: '[Chaen Hand KO, var(--fonts-sans) !important]' },
        // 한글이 낱말 중간에서 끊기지 않게 합니다.
        '&, &&& p': { wordBreak: 'keep-all' },
      },
    },
    size: {
      /** 크게 연 쪽지와 쓰는 쪽지입니다. */
      opened: { fontSize: '[calc(1.5rem * var(--hand))]' },
      /** 게시판에 꽂힌 쪽지입니다. */
      pinned: {
        fontSize: {
          base: '[calc(1.25rem * var(--hand))]',
          md: '[calc(1.5rem * var(--hand))]',
        },
      },
      /** 꽂힌 쪽지의 답글과 이름입니다. */
      small: {
        fontSize: {
          base: '[max(0.875rem, 1rem * var(--hand))]',
          md: '[calc(1.125rem * var(--hand))]',
        },
      },
    },
  },
});

const paperClass = css({
  position: 'relative',
  boxSizing: 'border-box',
  boxShadow: '[0 5px 10px rgb(0 0 0 / 0.32)]',
  color: '[#36291f]',
  '--colors-surface': '#fffdf6',
  '--colors-surface-muted': 'rgb(54 41 31 / 0.07)',
  '--colors-text': '#36291f',
  '--colors-muted': '#6b4f33',
  '--colors-border': 'rgb(54 41 31 / 0.2)',
  '--colors-border-strong': '#6b4f33',
  '--colors-primary': '#2f6354',
  '--colors-primary-subtle': 'rgb(47 99 84 / 0.14)',
  '--colors-focus-ring': '#2f6354',
  '--colors-error': 'var(--colors-red-700)',
});

const pinClass = css({
  position: 'absolute',
  top: '-4',
  left: '[50%]',
  width: '8',
  height: '8',
  translate: '[-50% 0]',
  filter: '[drop-shadow(0 2px 2px rgb(0 0 0 / 0.32))]',
  pointerEvents: 'none',
});
