/**
 * @vitest-environment node
 */

import { generateKeyPairSync, verify } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  querySearchAnalytics,
  resetSearchConsoleTokenForTest,
} from '@/shared/lib/google-search-console/query-search-analytics';

vi.mock('server-only', () => ({}));

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
  publicKeyEncoding: { format: 'pem', type: 'spki' },
});

const CONFIG = {
  clientEmail: 'bot@example.iam.gserviceaccount.com',
  privateKey,
  siteUrl: 'sc-domain:chaen.work',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status });

const decodePart = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

describe('querySearchAnalytics', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    resetSearchConsoleTokenForTest();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('서비스 계정 키로 서명한 JWT로 토큰을 받아, 그 토큰으로 사이트의 유입을 조회해야 한다', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ access_token: 'token-1', expires_in: 3600 }))
      .mockResolvedValueOnce(json({ rows: [{ clicks: 3, keys: ['https://chaen.work/a'] }] }));

    const rows = await querySearchAnalytics(CONFIG, { dimensions: ['page'], rowLimit: 5 });

    expect(rows).toEqual([{ clicks: 3, keys: ['https://chaen.work/a'] }]);

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0]!;
    expect(tokenUrl).toBe('https://oauth2.googleapis.com/token');
    const form = tokenInit!.body as URLSearchParams;
    expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');

    const [header, claims, signature] = form.get('assertion')!.split('.');
    expect(decodePart(header!)).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(decodePart(claims!)).toMatchObject({
      aud: 'https://oauth2.googleapis.com/token',
      iss: CONFIG.clientEmail,
      scope: 'https://www.googleapis.com/auth/webmasters.readonly',
    });
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${claims}`),
        publicKey,
        Buffer.from(signature!, 'base64url'),
      ),
    ).toBe(true);

    const [queryUrl, queryInit] = fetchMock.mock.calls[1]!;
    expect(queryUrl).toBe(
      'https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Achaen.work/searchAnalytics/query',
    );
    expect(queryInit).toMatchObject({
      body: JSON.stringify({ dimensions: ['page'], rowLimit: 5 }),
      headers: { authorization: 'Bearer token-1' },
      method: 'POST',
    });
  });

  it('토큰이 만료되기 전에는 다시 받지 않아야 한다', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ access_token: 'token-1', expires_in: 3600 }))
      .mockResolvedValueOnce(json({ rows: [] }))
      .mockResolvedValueOnce(json({}));

    await querySearchAnalytics(CONFIG, {});
    await querySearchAnalytics(CONFIG, {});

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2]![0]).toContain('searchAnalytics/query');
  });

  it('조회가 실패하면 Google이 준 메시지로 에러를 던져야 한다', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ access_token: 'token-1', expires_in: 3600 }))
      .mockResolvedValueOnce(json({ error: { message: 'quota exceeded' } }, 429));

    await expect(querySearchAnalytics(CONFIG, {})).rejects.toThrow('quota exceeded');
  });

  it('토큰 발급이 거절되면 조회하지 않고 에러를 던져야 한다', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: 'invalid_grant', error_description: 'Invalid JWT Signature.' }, 400),
    );

    await expect(querySearchAnalytics(CONFIG, {})).rejects.toThrow('Invalid JWT Signature.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
