/**
 * 테스트에서 `cloudflare:workers`를 대신하는 모듈입니다. 실제 Worker 바인딩은 테스트에 없어서,
 * DB가 필요한 테스트는 `@/shared/lib/db/client`를 `createTestDatabase()`로 바꿔 끼워야 합니다.
 * 바꾸지 않고 DB를 쓰면 바로 알 수 있게 접근할 때 오류를 냅니다. 비밀값만 테스트 값을 돌려줍니다.
 */
/** 테스트용 비밀값입니다. 실제 키가 아닙니다. */
const TEST_SECRETS: Record<string, string> = {
  BETTER_AUTH_SECRET: 'test-better-auth-secret-not-a-real-secret-0123456789',
  PASSWORD_PEPPER: 'test-pepper-not-a-real-secret',
  PASSWORD_PEPPER_ID: 'test',
};

/**
 * 테스트가 직접 끼우는 바인딩입니다. R2 버킷이 필요한 테스트는
 * `testBindings.FILES_PUBLIC = createTestFilesBucket()`처럼 넣고 끝나면 지웁니다.
 */
export const testBindings: Record<string, unknown> = {};

export const env = new Proxy(
  {},
  {
    get: (_target, name) => {
      if (typeof name === 'string' && Object.hasOwn(TEST_SECRETS, name)) return TEST_SECRETS[name];
      if (typeof name === 'string' && Object.hasOwn(testBindings, name)) return testBindings[name];

      throw new Error(
        `테스트에는 Worker 바인딩(${String(name)})이 없습니다. createTestDatabase()로 DB를 바꿔 끼우세요.`,
      );
    },
  },
);

export const waitUntil = (promise: Promise<unknown>) => {
  void promise;
};
