import { useEffect, useState } from 'react';

import { loadHandwriting } from '@/entities/guestbook/lib/load-handwriting';

/** 느린 망에서 글을 못 읽게 붙잡지 않도록, 글씨체를 기다리는 시간(ms)입니다. */
const WAIT = 3000;

/**
 * 쪽지를 어떤 글씨로 보여 줄지 정합니다. 기본 글꼴로 보이던 글이 손글씨로 바뀌면 크기와 줄이 함께 튀므로,
 * 한 번 정하면 게시판을 닫을 때까지 바꾸지 않습니다. 늦게 온 글씨체는 다음에 열 때 씁니다.
 *
 * @param texts 쪽지에 적을 글입니다. 글을 아직 받지 못했으면 `null`입니다.
 * @returns 글씨체를 기다리면 `waiting`, 손글씨로 보여 주면 `hand`, 기본 글꼴로 보여 주면 `plain`
 */
export const useHandwriting = (texts: readonly string[] | null) => {
  const [style, setStyle] = useState<'hand' | 'plain' | 'waiting'>('waiting');
  const hasTexts = texts !== null;

  useEffect(() => {
    if (!hasTexts) return;
    const timer = setTimeout(
      () => setStyle(current => (current === 'waiting' ? 'plain' : current)),
      WAIT,
    );

    return () => clearTimeout(timer);
  }, [hasTexts]);

  // 이어서 받은 글의 글자도 넘겨 보기 전에 받아 둡니다.
  useEffect(() => {
    if (!texts) return;
    let isCurrent = true;
    const settle = (next: 'hand' | 'plain') => () => {
      if (isCurrent) setStyle(current => (current === 'waiting' ? next : current));
    };
    loadHandwriting(texts).then(settle('hand'), settle('plain'));

    return () => {
      isCurrent = false;
    };
  }, [texts]);

  return style;
};
