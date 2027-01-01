/** 먼저 받기 시작했지만 아직 쓰는 쪽이 가져가지 않은 응답입니다. */
const early = new Map<string, { abort: AbortController; response: Promise<Response | null> }>();

/**
 * 엔진 코드가 오기 전에 파일을 받기 시작합니다. 쓰는 쪽은 `takeFetch`로 이어받습니다.
 *
 * `<link rel="preload">`는 쓰지 않습니다. Safari는 아직 받는 중인 preload를 이어 쓰지 않고
 * 같은 파일을 처음부터 한 번 더 받습니다.
 *
 * @param url 받을 주소입니다. 이미 받고 있으면 아무것도 하지 않습니다.
 * @param priority 엔진보다 늦어도 되는 파일은 `low`로 회선을 양보합니다.
 */
export const startFetch = (url: string, priority: RequestPriority = 'auto') => {
  if (early.has(url)) return;
  const abort = new AbortController();
  early.set(url, {
    abort,
    response: fetch(url, { priority, signal: abort.signal }).catch(() => null),
  });
};

/** 먼저 받기 시작해 아직 가져가지 않은 파일인지 봅니다. */
export const isFetchStarted = (url: string) => early.has(url);

/**
 * 먼저 받기 시작한 응답이 있으면 한 번만 넘기고, 없거나 연결이 끊겼으면 새로 받습니다.
 *
 * @param url `startFetch`에 넘긴 것과 같은 주소입니다.
 * @param signal 떠나면 기다리기와 남은 본문 받기를 함께 멈추는 신호입니다.
 * @throws 떠난 경우에는 `signal.reason`입니다.
 */
export const takeFetch = async (url: string, signal?: AbortSignal) => {
  const started = early.get(url);
  if (!started) return fetch(url, { signal });

  early.delete(url);
  const cancel = () => started.abort.abort(signal?.reason);
  if (signal?.aborted) cancel();
  else signal?.addEventListener('abort', cancel, { once: true });
  const response = await started.response;
  signal?.throwIfAborted();

  return response ?? fetch(url, { signal });
};
