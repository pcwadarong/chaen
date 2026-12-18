import { AsyncLocalStorage } from 'node:async_hooks';

const currentRequest = new AsyncLocalStorage<Request>();

/** 요청 하나를 처리하는 동안 `headers()`, `cookies()`가 그 요청을 읽게 합니다. workers/app.ts가 감쌉니다. */
export const runWithRequest = <T>(request: Request, run: () => T): T =>
  currentRequest.run(request, run);

const readRequest = () => {
  const request = currentRequest.getStore();
  if (!request) throw new Error('요청 밖에서 next/headers를 불렀습니다.');

  return request;
};

/** 지금 요청의 헤더입니다. Next와 달리 읽기만 합니다. */
export const headers = async (): Promise<Headers> => readRequest().headers;

/** 지금 요청의 쿠키를 읽습니다. 쿠키를 심는 일은 Better Auth 응답이 맡아 `set`은 막아 둡니다. */
export const cookies = async () => {
  const entries = (readRequest().headers.get('cookie') ?? '')
    .split(/;\s*/)
    .filter(Boolean)
    .map(pair => {
      const [name = '', value = ''] = pair.split(/=(.*)/s, 2);
      return { name, value: decodeURIComponent(value) };
    });

  return {
    get: (name: string) => entries.find(entry => entry.name === name),
    getAll: () => entries,
    set: () => {
      throw new Error('시험 앱은 쿠키를 서버 코드에서 심지 않습니다.');
    },
  };
};
