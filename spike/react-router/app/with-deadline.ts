/** React Router는 약 4.95초 뒤에 남은 데이터를 오류로 끝냅니다. 그보다 먼저 끝나야 합니다. */
const DEADLINE_MS = 4000;

/**
 * 늦게 와도 되는 데이터를 기다리다가, 너무 늦으면 대신 보여 줄 값으로 끝냅니다.
 * 그대로 두면 옆의 목록 하나가 늦었다는 이유로 글 전체가 오류 화면으로 바뀝니다.
 *
 * @param promise 기다릴 데이터입니다.
 * @param fallback 제때 오지 않거나 실패했을 때 쓸 값입니다.
 * @param onFallback 대신 쓸 값을 골랐을 때 부릅니다.
 * @returns 실패하지 않는 Promise입니다.
 */
export const withDeadline = async <T>(
  promise: Promise<T>,
  fallback: T,
  onFallback: () => void,
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${DEADLINE_MS}ms 안에 끝나지 않음`)), DEADLINE_MS);
  });

  try {
    return await Promise.race([promise, timeout]);
  } catch (error) {
    console.error('[deferred] 늦은 데이터를 빼고 화면을 마칩니다.', error);
    onFallback();

    return fallback;
  } finally {
    clearTimeout(timer);
  }
};
