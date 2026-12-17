const unsupported = (): never => {
  throw new Error('시험 앱은 로그인과 쓰기를 지원하지 않습니다.');
};

export const cookies = unsupported;
export const headers = unsupported;
