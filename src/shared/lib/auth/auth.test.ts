// @vitest-environment node

import type { DatabaseSync } from 'node:sqlite';

import { verifySecret } from '@/shared/lib/crypto/peppered-hash';
import type { Database } from '@/shared/lib/db/client';
import { createTestDatabase } from '@/shared/lib/test/test-database';

import {
  buildCreateAdminSql,
  hashAdminPassword,
} from '../../../../spike/react-router/scripts/create-admin.mjs';

let database: Database;
let sqlite: DatabaseSync;

vi.mock('@/shared/lib/db/client', () => ({ getDb: () => database }));

const ORIGIN = 'http://127.0.0.1:4310';
const EMAIL = 'admin@example.com';
const PASSWORD = 'correct horse battery staple';
/** 테스트 대역(cloudflare-workers.ts)의 비밀 키와 같아야 합니다. */
const TEST_PEPPER = { id: 'test', value: 'test-pepper-not-a-real-secret' };

/** otpauth 주소의 비밀값(base32)을 Better Auth가 저장한 원래 글자로 되돌립니다. */
const decodeBase32 = (value: string) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...value.replace(/=+$/, '')]
    .map(char => alphabet.indexOf(char).toString(2).padStart(5, '0'))
    .join('');
  const bytes = bits.match(/.{8}/g)!.map(byte => Number.parseInt(byte, 2));

  return new TextDecoder().decode(new Uint8Array(bytes));
};

/** 응답이 심은 쿠키를 다음 요청의 Cookie 헤더로 바꿉니다. 지운 쿠키는 뺍니다. */
const toCookieHeader = (response: Response, previous = '') => {
  const jar = new Map(
    previous
      .split('; ')
      .filter(Boolean)
      .map(pair => pair.split(/=(.*)/s, 2) as [string, string]),
  );
  response.headers.getSetCookie().forEach(cookie => {
    const [name = '', value = ''] = cookie.split(';')[0]!.split(/=(.*)/s, 2);
    if (value) jar.set(name, value);
    else jar.delete(name);
  });

  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
};

describe('관리자 로그인(Better Auth)', () => {
  let call: (path: string, body?: unknown, cookie?: string, ip?: string) => Promise<Response>;
  let generateTotp: (secret: string) => Promise<string>;

  beforeEach(async () => {
    vi.resetModules();
    ({ database, sqlite } = createTestDatabase());
    sqlite.exec(
      buildCreateAdminSql({
        email: EMAIL,
        passwordHash: hashAdminPassword(PASSWORD, TEST_PEPPER),
      }),
    );

    const { getAuth } = await import('@/shared/lib/auth/auth');
    const auth = getAuth();
    call = (path, body, cookie = '', ip = '203.0.113.1') =>
      auth.handler(
        new Request(`${ORIGIN}/api/auth${path}`, {
          body: body === undefined ? undefined : JSON.stringify(body),
          headers: {
            'cf-connecting-ip': ip,
            'content-type': 'application/json',
            cookie,
            origin: ORIGIN,
          },
          method: body === undefined ? 'GET' : 'POST',
        }),
      );
    generateTotp = async secret =>
      (
        await auth.api.generateTOTP({
          body: { secret },
          headers: new Headers({ host: '127.0.0.1:4310' }),
        })
      ).code;
  });

  afterEach(() => {
    sqlite.close();
  });

  /** 비밀번호로 로그인하고, OTP 앱을 등록해 관리자 상태를 만듭니다. */
  const enrollTwoFactor = async () => {
    const signIn = await call('/sign-in/email', { email: EMAIL, password: PASSWORD });
    let cookie = toCookieHeader(signIn);
    const enable = await call('/two-factor/enable', { password: PASSWORD }, cookie);
    cookie = toCookieHeader(enable, cookie);
    const { totpURI } = (await enable.json()) as { totpURI: string };
    const secret = decodeBase32(new URL(totpURI).searchParams.get('secret')!);
    const verify = await call(
      '/two-factor/verify-totp',
      { code: await generateTotp(secret) },
      cookie,
    );

    return { cookie: toCookieHeader(verify, cookie), secret, verify };
  };

  it('스크립트로 만든 관리자 비밀번호 해시는, 앱의 해시 확인을 통과해야 한다', () => {
    expect(verifySecret(PASSWORD, hashAdminPassword(PASSWORD, TEST_PEPPER))).toBe(true);
    expect(verifySecret('wrong', hashAdminPassword(PASSWORD, TEST_PEPPER))).toBe(false);
  });

  it('OTP 앱을 등록하기 전에는, 비밀번호만으로 세션이 생기지만 OTP는 꺼져 있어야 한다', async () => {
    const response = await call('/sign-in/email', { email: EMAIL, password: PASSWORD });

    expect(response.status).toBe(200);
    const session = await call('/get-session', undefined, toCookieHeader(response));
    expect(await session.json()).toMatchObject({ user: { email: EMAIL, twoFactorEnabled: false } });
  });

  it('첫 OTP 코드를 확인하면, 계정의 OTP가 켜져야 한다', async () => {
    const { cookie, verify } = await enrollTwoFactor();

    expect(verify.status).toBe(200);
    const session = await call('/get-session', undefined, cookie);
    expect(await session.json()).toMatchObject({ user: { twoFactorEnabled: true } });
  });

  it('OTP를 켠 뒤에는, 비밀번호만으로 세션이 생기지 않고 OTP 코드까지 맞혀야 한다', async () => {
    const { secret } = await enrollTwoFactor();

    const signIn = await call('/sign-in/email', { email: EMAIL, password: PASSWORD });
    expect(await signIn.clone().json()).toMatchObject({ twoFactorRedirect: true });
    const pending = toCookieHeader(signIn);
    const before = await call('/get-session', undefined, pending);
    expect(await before.json()).toBeNull();

    const wrong = await call('/two-factor/verify-totp', { code: '000000' }, pending);
    expect(wrong.status).toBe(401);

    const verify = await call(
      '/two-factor/verify-totp',
      { code: await generateTotp(secret) },
      pending,
    );
    const after = await call('/get-session', undefined, toCookieHeader(verify, pending));
    expect(await after.json()).toMatchObject({ user: { email: EMAIL, twoFactorEnabled: true } });
  });

  it('비밀번호가 틀리면, 401을 돌려줘야 한다', async () => {
    const response = await call('/sign-in/email', { email: EMAIL, password: 'wrong password!' });

    expect(response.status).toBe(401);
  });

  it('같은 IP에서 10분 안에 6번째 로그인 시도는, 429로 막아야 한다', async () => {
    const attempt = () => call('/sign-in/email', { email: EMAIL, password: 'wrong password!' });
    for (let index = 0; index < 5; index += 1) expect((await attempt()).status).toBe(401);

    expect((await attempt()).status).toBe(429);
    const otherIp = await call(
      '/sign-in/email',
      { email: EMAIL, password: PASSWORD },
      '',
      '198.51.100.7',
    );
    expect(otherIp.status).toBe(200);
  });

  it.each(['/sign-up/email', '/request-password-reset', '/delete-user'])(
    '관리자에게 필요 없는 %s 주소는, 막혀 있어야 한다',
    async path => {
      const response = await call(path, {
        email: 'new@example.com',
        name: 'x',
        password: PASSWORD,
      });

      expect(response.status).toBe(404);
    },
  );
});
