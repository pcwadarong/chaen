'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { css } from 'styled-system/css';

import { resolveSceneBleed } from '@/entities/scene/model/scene-bleed';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';

/** 페이지의 높이와 장면 위에 얹은 글자의 자리가 함께 읽습니다. Panda 스타일은 이 이름을 문자열로 씁니다. */
const SCENE_BLEED_CSS_VAR = '--scene-bleed';

/** 입력을 끝내고 키보드가 다 내려갈 때까지 기다리는 시간입니다. */
const KEYBOARD_CLOSE_MS = 400;

/** Safari가 띠의 색을 읽을 만큼 붙여 두는 시간입니다. iOS 26.5 시뮬레이터에서는 300ms로도 됐습니다. */
const BAR_TINT_RESET_MS = 600;

/**
 * 막대에 남은 이전 화면의 메뉴 색을 지웁니다.
 *
 * iOS Safari는 화면 끝에 붙은 `fixed`·`sticky` 요소의 색으로 막대 뒤를 칠하고, 그 요소가 사라져도 색을 놓지 않습니다.
 * 바탕과 같은 색의 띠를 잠깐 붙였다 떼면 장면이 다시 비칩니다. 띠가 12px보다 얇으면 Safari가 무시합니다.
 *
 * @returns 떼기 전에 떠날 때 부르는 정리 함수입니다.
 */
const resetBarTint = () => {
  const strip = document.createElement('div');
  strip.setAttribute('aria-hidden', 'true');
  strip.className = stripClass;
  document.body.append(strip);
  const timer = window.setTimeout(() => strip.remove(), BAR_TINT_RESET_MS);

  return () => {
    window.clearTimeout(timer);
    strip.remove();
  };
};

/** 막대 뒤가 비쳐 보이는 iOS Safari만 키웁니다. 막대가 불투명한 브라우저에서는 안 보이는 곳을 그리게 됩니다. */
const hasTranslucentBars = () =>
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('-webkit-touch-callout', 'none');

/**
 * 화면을 꽉 채우는 장면이 iOS Safari의 위아래 막대 뒤까지 그려지게 합니다.
 *
 * 막대 뒤에는 `fixed`가 아니라 문서 흐름에 있는 내용만 그려집니다. 그래서 페이지를 화면보다 크게 만들고
 * 가운데로 스크롤해 둡니다. 쓰는 페이지의 높이는 `100dvh + 2 * var(--scene-bleed)`여야 합니다.
 *
 * @returns 위와 아래로 각각 더 그린 높이(CSS 픽셀)입니다. 카메라가 구도를 지키는 데 씁니다.
 */
export const useSceneBleed = () => {
  const [bleed, setBleed] = useState(0);

  useLayoutEffect(() => {
    if (!hasTranslucentBars()) return;

    /** 막대가 접히거나 기기를 돌리면 다시 잽니다. 글자를 쓰는 동안의 크기 변화는 키보드라서 무시합니다. */
    const measure = () => {
      if (isTypingTarget(document.activeElement)) return;
      setBleed(
        resolveSceneBleed(window.screen, { height: window.innerHeight, width: window.innerWidth }),
      );
    };

    let timer = 0;
    /** 글자를 쓰는 동안 기기를 돌렸을 수 있어, 키보드가 내려간 뒤에 다시 잽니다. */
    const measureAfterTyping = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(measure, KEYBOARD_CLOSE_MS);
    };

    measure();
    window.addEventListener('resize', measure);
    document.addEventListener('focusout', measureAfterTyping);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      document.removeEventListener('focusout', measureAfterTyping);
    };
  }, []);

  useEffect(() => (hasTranslucentBars() ? resetBarTint() : undefined), []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty(SCENE_BLEED_CSS_VAR, `${bleed}px`);

    return () => {
      root.style.removeProperty(SCENE_BLEED_CSS_VAR);
    };
  }, [bleed]);

  useEffect(() => {
    if (bleed === 0) return;

    /** 페이지를 옮기면 라우터가 맨 위로 올리므로, 벗어날 때마다 가운데로 되돌립니다. */
    const center = () => {
      if (isTypingTarget(document.activeElement)) return;
      if (Math.abs(window.scrollY - bleed) > 1)
        window.scrollTo({ behavior: 'instant', left: 0, top: bleed });
    };
    let frame = 0;
    /** 초점이 다음 입력칸으로 옮겨 간 뒤에 확인합니다. */
    const centerAfterFocus = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(center);
    };

    center();
    window.addEventListener('scroll', center, { passive: true });
    document.addEventListener('focusout', centerAfterFocus);

    return () => {
      // 떠난 뒤에 실행되면 다음 페이지가 스크롤됩니다.
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', center);
      document.removeEventListener('focusout', centerAfterFocus);
    };
  }, [bleed]);

  return bleed;
};

/* 색은 `globals.css`가 꽉 채운 장면의 바탕에 칠하는 색과 같아야 합니다. */
const stripClass = css({
  position: 'fixed',
  top: '0',
  insetInline: '0',
  zIndex: '50',
  height: '4',
  backgroundColor: '[#14151a]',
  pointerEvents: 'none',
});
