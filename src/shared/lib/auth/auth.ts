import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins';
import { env } from 'cloudflare:workers';

import { AUTH_BASE_PATH, AUTH_COOKIE_PREFIX } from '@/shared/lib/auth/auth-cookie';
import { hashSecret, verifySecret } from '@/shared/lib/crypto/peppered-hash';
import { getDb } from '@/shared/lib/db/client';
import {
  authAccounts,
  authRateLimits,
  authSessions,
  authTwoFactors,
  authUsers,
  authVerifications,
} from '@/shared/lib/db/schema';

import 'server-only';

/** 로그인 화면이 열리는 주소입니다. 다른 주소에서 온 로그인 요청은 Better Auth가 거절합니다. */
const ALLOWED_HOSTS = ['chaen.work', '127.0.0.1:4310'];

/**
 * 관리자 한 명만 쓰므로 필요 없는 기능의 주소는 막습니다.
 * 회원가입, 비밀번호 재설정, 계정 삭제, 메일 OTP가 열려 있으면 그만큼 공격할 자리가 생깁니다.
 */
const DISABLED_PATHS = [
  '/sign-up/email',
  '/request-password-reset',
  '/reset-password',
  '/change-email',
  '/delete-user',
  '/two-factor/send-otp',
  '/two-factor/verify-otp',
];

const createAuth = () =>
  betterAuth({
    advanced: {
      cookiePrefix: AUTH_COOKIE_PREFIX,
      database: { generateId: () => crypto.randomUUID() },
      // Cloudflare가 넣는 방문자 IP입니다. 다른 헤더는 방문자가 마음대로 보낼 수 있습니다.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
    basePath: AUTH_BASE_PATH,
    baseURL: { allowedHosts: ALLOWED_HOSTS },
    database: drizzleAdapter(getDb(), {
      provider: 'sqlite',
      schema: {
        account: authAccounts,
        rateLimit: authRateLimits,
        session: authSessions,
        twoFactor: authTwoFactors,
        user: authUsers,
        verification: authVerifications,
      },
    }),
    disabledPaths: DISABLED_PATHS,
    emailAndPassword: {
      disableSignUp: true,
      enabled: true,
      // 기본 해시(순수 JS scrypt)는 Workers 무료 플랜 CPU 한도를 넘길 수 있어 방문자 비밀번호와 같은 해시를 씁니다.
      password: {
        hash: async password => hashSecret(password),
        verify: async ({ hash, password }) => verifySecret(password, hash),
      },
    },
    plugins: [twoFactor({ issuer: 'chaen' })],
    rateLimit: {
      customRules: {
        '/sign-in/email': { max: 5, window: 60 * 10 },
        '/two-factor/verify-backup-code': { max: 5, window: 60 * 10 },
        '/two-factor/verify-totp': { max: 5, window: 60 * 10 },
      },
      enabled: true,
      storage: 'database',
    },
    secret: env.BETTER_AUTH_SECRET,
  });

export type Auth = ReturnType<typeof createAuth>;

let auth: Auth | undefined;

/**
 * 관리자 로그인을 맡는 Better Auth 객체를 돌려줍니다.
 * Worker 바인딩과 비밀값은 인스턴스가 살아 있는 동안 바뀌지 않아 한 번 만든 객체를 다시 씁니다.
 *
 * @returns Better Auth 객체. `handler`로 `/api/auth/*` 요청을 처리하고, `api`로 서버에서 세션을 읽습니다
 */
export const getAuth = (): Auth => {
  auth ??= createAuth();
  return auth;
};
