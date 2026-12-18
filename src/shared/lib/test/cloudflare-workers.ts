/**
 * 테스트에서 `cloudflare:workers`를 대신하는 모듈입니다. 실제 Worker 바인딩은 테스트에 없어서,
 * DB가 필요한 테스트는 `@/shared/lib/db/client`를 `createTestDatabase()`로 바꿔 끼워야 합니다.
 * 바꾸지 않고 DB를 쓰면 바로 알 수 있게 접근할 때 오류를 냅니다.
 */
export const env = new Proxy(
  {},
  {
    get: (_target, name) => {
      throw new Error(
        `테스트에는 Worker 바인딩(${String(name)})이 없습니다. createTestDatabase()로 DB를 바꿔 끼우세요.`,
      );
    },
  },
);

export const waitUntil = (promise: Promise<unknown>) => {
  void promise;
};
