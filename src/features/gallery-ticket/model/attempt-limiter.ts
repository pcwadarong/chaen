const MAX_FAILURES = 8;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED_KEYS = 5000;

/**
 * 일정 시간 동안 틀린 횟수를 제한하는 메모리 카운터를 만듭니다. 맞은 입력은 세지 않습니다.
 * 서버리스 인스턴스마다 따로 세므로 보조 장치입니다. 주 방어선은 코드의 길이입니다.
 */
export const createAttemptLimiter = () => {
  const failuresByKey = new Map<string, { count: number; resetAt: number }>();

  return {
    /** 더 시도할 수 없는 방문자인지 확인합니다. */
    isBlocked: (key: string, now = Date.now()): boolean => {
      const failures = failuresByKey.get(key);

      return Boolean(failures && failures.resetAt > now && failures.count >= MAX_FAILURES);
    },
    /** 틀린 시도를 한 번 기록합니다. */
    recordFailure: (key: string, now = Date.now()) => {
      const failures = failuresByKey.get(key);

      if (failures && failures.resetAt > now) {
        failures.count += 1;
        return;
      }

      if (failuresByKey.size >= MAX_TRACKED_KEYS) failuresByKey.clear();
      failuresByKey.set(key, { count: 1, resetAt: now + WINDOW_MS });
    },
  };
};
