const TYPING_SELECTOR = 'input, textarea, select, [contenteditable="true"], [role="menu"]';

/**
 * 글을 쓰거나 메뉴를 고르는 중인지 확인합니다. 그동안에는 장면이 키나 스크롤을 가로채지 않습니다.
 */
export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof Element && target.closest(TYPING_SELECTOR) !== null;
