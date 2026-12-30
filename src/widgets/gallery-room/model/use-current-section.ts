'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { findCurrentSection } from '@/widgets/gallery-room/model/find-current-section';

/** 직접 스크롤한다고 볼 수 있는 입력입니다. */
const SCROLL_INPUTS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

/**
 * 화면을 스크롤하는 요소입니다. 넓은 화면은 앱 틀의 안쪽, 좁은 화면은 문서입니다.
 */
const findScroller = (element: Element) => {
  const frame = element.closest('[data-app-scroll-viewport="true"]');

  return frame && /auto|scroll/.test(getComputedStyle(frame).overflowY)
    ? frame
    : document.documentElement;
};

/**
 * 스크롤하다 차례가 온 묶음을 따라갑니다.
 *
 * @param count 묶음 수입니다.
 * @returns 보고 있는 묶음의 순번, 묶음마다 붙일 ref, 묶음으로 가는 함수와 보여주기만 하는 함수입니다.
 */
export const useCurrentSection = (count: number) => {
  const sectionsRef = useRef<(HTMLElement | null)[]>([]);
  /** 이름을 눌러 가는 동안에는 지나치는 묶음으로 바뀌지 않게 붙잡습니다. */
  const isHeldRef = useRef(false);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (count < 2) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const sections = sectionsRef.current.slice(0, count).filter(section => section !== null);
      if (isHeldRef.current || sections.length === 0) return;

      const { clientHeight, scrollHeight, scrollTop } = findScroller(sections[0]);
      setCurrent(
        findCurrentSection(
          sections.map(section => section.getBoundingClientRect()),
          clientHeight,
          scrollHeight - clientHeight - scrollTop,
          scrollTop,
        ),
      );
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    const release = () => {
      isHeldRef.current = false;
    };

    schedule();
    // 스크롤 이벤트는 올라오지 않아, 어느 쪽이 스크롤되든 잡히도록 내려가는 길에서 듣습니다.
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    for (const type of SCROLL_INPUTS)
      window.addEventListener(type, release, { capture: true, passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      for (const type of SCROLL_INPUTS)
        window.removeEventListener(type, release, { capture: true });
    };
  }, [count]);

  /** 묶음의 처음을 보여줍니다. 초점은 옮기지 않아, 막 열린 페이지에 초점 테두리가 생기지 않습니다. */
  const showFrom = useCallback((index: number, behavior: ScrollBehavior = 'instant') => {
    const section = sectionsRef.current[index];
    if (!section) return;

    isHeldRef.current = true;
    setCurrent(index);
    section.scrollIntoView({ behavior, block: 'start' });
  }, []);
  /** 묶음의 처음으로 갑니다. 초점도 옮겨, 키보드로 눌렀으면 이어서 그 묶음의 작품으로 넘어갑니다. */
  const goTo = useCallback(
    (index: number, behavior: ScrollBehavior) => {
      sectionsRef.current[index]?.focus({ preventScroll: true });
      showFrom(index, behavior);
    },
    [showFrom],
  );
  const register = useCallback((index: number, element: HTMLElement | null) => {
    sectionsRef.current[index] = element;
  }, []);

  return { current, goTo, register, showFrom };
};
