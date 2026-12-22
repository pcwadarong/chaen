import type { GoogleSearchConsoleConfig } from '@/shared/lib/google-search-console/config';

import 'server-only';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const READONLY_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const TOKEN_LIFETIME_SECONDS = 3600;
// 만료 직전 토큰으로 요청하다 실패하지 않게 1분 일찍 새로 받습니다.
const TOKEN_REFRESH_MARGIN_MS = 60_000;

export type SearchAnalyticsRow = {
  clicks?: number | null;
  ctr?: number | null;
  impressions?: number | null;
  keys?: string[] | null;
  position?: number | null;
};

export type SearchAnalyticsRequest = Record<string, unknown>;

let cachedToken: { clientEmail: string; expiresAt: number; value: string } | null = null;

const encoder = new TextEncoder();

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');

const encodeJsonPart = (value: unknown) => toBase64Url(encoder.encode(JSON.stringify(value)));

/** 서비스 계정 키(PKCS#8 PEM)를 서명용 키로 읽습니다. */
const importPrivateKey = (pem: string) => {
  const base64 = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(base64), char => char.charCodeAt(0));

  return crypto.subtle.importKey(
    'pkcs8',
    der,
    { hash: 'SHA-256', name: 'RSASSA-PKCS1-v1_5' },
    false,
    ['sign'],
  );
};

/**
 * 서비스 계정으로 서명한 JWT를 만들어 Google 접근 토큰과 바꿉니다.
 *
 * googleapis의 GoogleAuth가 하던 일과 같습니다. 패키지가 Worker 서버 코드의 대부분을 차지해서 직접 합니다.
 *
 * @param config - Search Console 서비스 계정 설정
 * @param now - 현재 시각(ms)
 * @returns 접근 토큰과 만료 시각(ms)
 */
const requestAccessToken = async (config: GoogleSearchConsoleConfig, now: number) => {
  const issuedAt = Math.floor(now / 1000);
  const unsigned = `${encodeJsonPart({ alg: 'RS256', typ: 'JWT' })}.${encodeJsonPart({
    aud: TOKEN_URL,
    exp: issuedAt + TOKEN_LIFETIME_SECONDS,
    iat: issuedAt,
    iss: config.clientEmail,
    scope: READONLY_SCOPE,
  })}`;
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    await importPrivateKey(config.privateKey),
    encoder.encode(unsigned),
  );

  const response = await fetch(TOKEN_URL, {
    body: new URLSearchParams({
      assertion: `${unsigned}.${toBase64Url(new Uint8Array(signature))}`,
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    }),
    method: 'POST',
  });
  const body = (await response.json().catch(() => null)) as {
    access_token?: string;
    error_description?: string;
    expires_in?: number;
  } | null;
  if (!response.ok || !body?.access_token) {
    throw new Error(body?.error_description || `Google 토큰 발급 실패 (${response.status})`);
  }

  return {
    expiresAt: now + (body.expires_in ?? TOKEN_LIFETIME_SECONDS) * 1000,
    value: body.access_token,
  };
};

/** 만료 전까지 접근 토큰을 모듈에 두고 다시 씁니다. */
const getAccessToken = async (config: GoogleSearchConsoleConfig) => {
  const now = Date.now();
  if (
    cachedToken?.clientEmail === config.clientEmail &&
    cachedToken.expiresAt - TOKEN_REFRESH_MARGIN_MS > now
  ) {
    return cachedToken.value;
  }

  const token = await requestAccessToken(config, now);
  cachedToken = { clientEmail: config.clientEmail, ...token };

  return token.value;
};

/**
 * Search Console의 searchAnalytics.query를 부르고 row 목록을 돌려줍니다.
 *
 * @param config - Search Console 서비스 계정 설정
 * @param requestBody - searchAnalytics.query 요청 본문(dimensions, startDate 등)
 * @returns 조회된 row. 결과가 없으면 빈 배열
 * @throws 토큰 발급이나 조회가 실패하면 Google이 준 메시지로 Error를 던집니다
 */
export const querySearchAnalytics = async (
  config: GoogleSearchConsoleConfig,
  requestBody: SearchAnalyticsRequest,
): Promise<SearchAnalyticsRow[]> => {
  const response = await fetch(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.siteUrl)}/searchAnalytics/query`,
    {
      body: JSON.stringify(requestBody),
      headers: {
        authorization: `Bearer ${await getAccessToken(config)}`,
        'content-type': 'application/json',
      },
      method: 'POST',
    },
  );
  const body = (await response.json().catch(() => null)) as {
    error?: { message?: string };
    rows?: SearchAnalyticsRow[];
  } | null;
  if (!response.ok) {
    throw new Error(body?.error?.message || `Search Console 조회 실패 (${response.status})`);
  }

  return body?.rows ?? [];
};

/** 테스트에서 모듈에 남은 토큰을 지웁니다. */
export const resetSearchConsoleTokenForTest = () => {
  cachedToken = null;
};
