import type { GalleryState } from '@/entities/gallery/model/schema';

/** `isFromOtherTab`이면 이 탭이 들고 있는 사진 목록도 오래됐을 수 있습니다. */
type StateListener = (state: GalleryState, isFromOtherTab: boolean) => void;

const SAVE_LOCK_NAME = 'gallery-save';
const STATE_CHANNEL_NAME = 'gallery-state';
/** 저장 결과가 다른 탭에 닿기를 기다리는 시간입니다. */
const STATE_DELIVERY_MS = 100;

/**
 * 갤러리와 권한 화면이 함께 쓰는 저장 순서입니다.
 * 작품의 자리나 사진 설명은 화면의 목록을 통째로 보내므로, 앞선 저장의 결과를 받은 뒤에 보내야 합니다.
 */
let queue: Promise<unknown> = Promise.resolve();
/** 읽는 사이에 설정이 바뀌었는지 알기 위해, 이 탭의 저장과 다른 탭에서 받은 결과를 셉니다. */
let changeCount = 0;
let channel: BroadcastChannel | null = null;
const listeners = new Set<StateListener>();

const notify: StateListener = (state, isFromOtherTab) =>
  listeners.forEach(listener => listener(state, isFromOtherTab));

/**
 * 다른 탭의 저장 결과를 받는 통로를 엽니다. 서버에서는 부르지 않습니다.
 */
const openChannel = () => {
  if (channel || typeof BroadcastChannel === 'undefined') return;

  channel = new BroadcastChannel(STATE_CHANNEL_NAME);
  channel.onmessage = ({ data }: MessageEvent<GalleryState>) => {
    changeCount += 1;
    notify(data, true);
  };
};

/**
 * 같은 브라우저의 다른 탭이 저장하는 중이면 기다립니다.
 * 이 기능이 없는 브라우저에서는 서버가 겹친 저장을 막습니다.
 *
 * 저장 결과는 돌려준 뒤에도 잠시 차례를 쥐고 있습니다. 바로 넘기면 결과 메시지보다 차례가 먼저 닿아,
 * 다음 탭이 옛 설정으로 저장합니다.
 */
const withTabLock = <T>(save: () => Promise<T>): Promise<T> => {
  if (typeof navigator === 'undefined' || !navigator.locks) return save();

  return new Promise((resolve, reject) => {
    navigator.locks
      .request(SAVE_LOCK_NAME, async () => {
        resolve(await save());
        await new Promise(release => setTimeout(release, STATE_DELIVERY_MS));
      })
      .catch(reject);
  });
};

/**
 * 앞선 저장이 끝난 뒤에 실행합니다. 다른 탭의 저장도 기다립니다.
 *
 * @param save 실패를 스스로 처리해 거부하지 않는 저장입니다.
 * @returns 저장의 결과입니다.
 */
export const enqueueGallerySave = <T>(save: () => Promise<T>): Promise<T> => {
  changeCount += 1;
  const task = queue.then(() => withTabLock(save));
  queue = task.catch(() => undefined);

  return task;
};

/**
 * 저장된 최신 설정을 열려 있는 화면과 다른 탭에 알립니다.
 */
export const publishGalleryState = (state: GalleryState) => {
  notify(state, false);
  channel?.postMessage(state);
};

/**
 * 다른 화면과 다른 탭에서 시작한 저장까지 포함해 최신 설정을 받습니다.
 *
 * @returns 그만 받는 함수입니다.
 */
export const subscribeGalleryState = (listener: StateListener) => {
  openChannel();
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

/**
 * 진행 중인 저장이 끝난 뒤에 읽습니다. 읽는 동안 설정이 바뀌었으면 끝나기를 기다려 다시 읽습니다.
 *
 * @param read 서버에서 설정을 읽는 함수입니다.
 * @returns 마지막 저장까지 담긴 결과입니다.
 */
export const readAfterGallerySaves = async <T>(read: () => Promise<T>): Promise<T> => {
  for (;;) {
    await queue;
    const countBeforeRead = changeCount;
    const result = await read();
    if (countBeforeRead === changeCount) return result;
  }
};
