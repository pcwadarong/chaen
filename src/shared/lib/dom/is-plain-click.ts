type ClickLike = Pick<MouseEvent, 'altKey' | 'button' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;

/**
 * 새 탭이나 새 창으로 열려는 누름이 아닌지 확인합니다. 링크의 동작을 바꾸는 곳에서 씁니다.
 *
 * @param event 링크를 누른 이벤트입니다.
 * @returns 그냥 누른 것이면 참입니다.
 */
export const isPlainClick = (event: ClickLike) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
