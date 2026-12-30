import type { GalleryState } from '@/entities/gallery/model/schema';

type StateListener = (state: GalleryState) => void;

/**
 * 갤러리와 권한 화면이 함께 쓰는 저장 순서입니다.
 * 설정은 한 파일이라, 화면을 옮기는 사이에 저장이 겹치면 먼저 저장한 변경이 사라집니다.
 */
let queue: Promise<unknown> = Promise.resolve();
let requestCount = 0;
const listeners = new Set<StateListener>();

/**
 * 앞선 저장이 끝난 뒤에 실행합니다.
 *
 * @param save 실패를 스스로 처리해 거부하지 않는 저장입니다.
 * @returns 저장의 결과입니다.
 */
export const enqueueGallerySave = <T>(save: () => Promise<T>): Promise<T> => {
  requestCount += 1;
  const task = queue.then(save);
  queue = task.catch(() => undefined);

  return task;
};

/**
 * 저장된 최신 설정을 열려 있는 화면에 알립니다.
 */
export const publishGalleryState: StateListener = state =>
  listeners.forEach(listener => listener(state));

/**
 * 다른 화면에서 시작한 저장까지 포함해 최신 설정을 받습니다.
 *
 * @returns 그만 받는 함수입니다.
 */
export const subscribeGalleryState = (listener: StateListener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

/**
 * 진행 중인 저장이 끝난 뒤에 읽습니다. 읽는 동안 새 저장이 시작됐으면 끝나기를 기다려 다시 읽습니다.
 *
 * @param read 서버에서 설정을 읽는 함수입니다.
 * @returns 마지막 저장까지 담긴 결과입니다.
 */
export const readAfterGallerySaves = async <T>(read: () => Promise<T>): Promise<T> => {
  for (;;) {
    await queue;
    const countBeforeRead = requestCount;
    const result = await read();
    if (countBeforeRead === requestCount) return result;
  }
};
