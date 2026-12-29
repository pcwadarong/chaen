const TYPING_SELECTOR = 'input, textarea, select, [contenteditable="true"], [role="menu"]';

/**
 * 글을 쓰거나 메뉴를 고르는 중인지 확인합니다. 그동안에는 장면이 키나 스크롤을 가로채지 않습니다.
 */
export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof Element && target.closest(TYPING_SELECTOR) !== null;

/**
 * 화면을 덮는 창 안인지 확인합니다. 메뉴 서랍을 연 동안 뒤의 장면이 키에 반응하지 않게 합니다.
 */
export const isInModal = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[aria-modal="true"]') !== null;
