import type { SavedGalleryState } from '@/entities/gallery/model/schema';

type StateListener = (state: SavedGalleryState) => void;

/**
 * 갤러리와 권한 화면이 함께 쓰는 저장 순서입니다.
 * 작품의 자리는 화면의 목록을 통째로 보내므로, 앞선 저장의 결과를 받은 뒤에 보내야 합니다.
 * 다른 탭이나 기기의 저장은 기다리지 않습니다. 서버가 설정의 번호를 비교해 알아챕니다.
 */
let queue: Promise<unknown> = Promise.resolve();
/** 읽는 사이에 저장이 시작됐는지 알기 위해 셉니다. */
let saveCount = 0;
const listeners = new Set<StateListener>();

/**
 * 앞선 저장이 끝난 뒤에 실행합니다.
 *
 * @param save 실패를 스스로 처리해 거부하지 않는 저장입니다.
 * @returns 저장의 결과입니다.
 */
export const enqueueGallerySave = <T>(save: () => Promise<T>): Promise<T> => {
  saveCount += 1;
  const task = queue.then(save);
  queue = task.catch(() => undefined);

  return task;
};

/**
 * 저장된 최신 설정을 열려 있는 화면에 알립니다.
 */
export const publishGalleryState = (state: SavedGalleryState) =>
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
    const countBeforeRead = saveCount;
    const result = await read();
    if (countBeforeRead === saveCount) return result;
  }
};
