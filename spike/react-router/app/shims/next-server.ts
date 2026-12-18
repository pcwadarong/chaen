export const NextResponse = Response;

/**
 * 응답 뒤에 할 일을 기다리지 않고 시작만 합니다. 대시보드가 갤러리 저장소 모듈을 불러와서 필요합니다.
 * Worker는 응답을 보낸 뒤 끝나지 않은 일을 끊을 수 있어, 갤러리 관리자 쓰기를 옮기는 단계(4c)에서 waitUntil로 바꿉니다.
 */
export const after = (task: (() => unknown) | Promise<unknown>) => {
  void Promise.resolve()
    .then(() => (typeof task === 'function' ? task() : task))
    .catch(error => console.error('[after] 실패했습니다.', error));
};
