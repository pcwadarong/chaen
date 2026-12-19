/** 로그인은 3단계에서 옮깁니다. 그때까지 모든 요청을 로그인하지 않은 방문자로 봅니다. */
export const cookies = async () => ({
  get: (_name: string) => undefined,
  getAll: () => [],
  set: () => {
    throw new Error('시험 앱은 쿠키를 쓰지 않습니다.');
  },
});

export const headers = (): never => {
  throw new Error('시험 앱은 요청 헤더 읽기를 지원하지 않습니다.');
};
