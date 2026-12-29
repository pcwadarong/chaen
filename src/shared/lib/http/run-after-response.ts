import { waitUntil } from 'cloudflare:workers';

import 'server-only';

/**
 * 응답을 보낸 뒤에 할 일을 맡깁니다. Worker는 응답 뒤 끝나지 않은 일을 끊을 수 있어 waitUntil로 넘깁니다.
 * 갤러리 상태를 저장한 뒤 지난 상태 파일을 지우는 일이 여기로 옵니다.
 */
export const runAfterResponse = (task: (() => unknown) | Promise<unknown>) => {
  waitUntil(
    Promise.resolve()
      .then(() => (typeof task === 'function' ? task() : task))
      .catch(error => console.error('[run-after-response] 실패했습니다.', error)),
  );
};
