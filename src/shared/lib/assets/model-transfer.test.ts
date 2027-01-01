// @vitest-environment node
import { gzipSync } from 'node:zlib';

import { afterEach, expect, it, vi } from 'vitest';

import { startFetch } from '@/shared/lib/assets/early-fetch';
import { modelTransferUrl, readPackedModel } from '@/shared/lib/assets/model-transfer';

const url = '/models/closet/v5/base.glb';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('배포 파일을 미리 받고 열 때 같은 압축 주소를 사용하며 원본 바이트가 복원되어야 한다', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  const bytes = Uint8Array.of(0, 1, 2, 3, 254, 255);
  const request = vi.fn(async () => new Response(new Uint8Array(gzipSync(bytes))));
  vi.stubGlobal('fetch', request);
  expect(modelTransferUrl(url)).toBe(url + '.gz');
  const signal = new AbortController().signal;
  expect(await readPackedModel(url, signal)).toEqual(bytes.buffer);
  expect(request).toHaveBeenCalledWith(modelTransferUrl(url), { signal });
});

it('개발 중이거나 압축 해제를 지원하지 않으면 원본만 요청해야 한다', () => {
  expect(modelTransferUrl(url)).toBe(url);
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubGlobal('DecompressionStream', undefined);
  expect(modelTransferUrl(url)).toBe(url);
});

it('압축을 풀 수 없는 브라우저라면, 미리 받던 원본을 넘기고 받던 것이 없을 때만 기존 로더에 맡겨야 한다', async () => {
  const bytes = Uint8Array.of(1, 2, 3);
  const request = vi.fn(async () => new Response(bytes));
  vi.stubGlobal('fetch', request);
  startFetch(modelTransferUrl(url));
  expect(await readPackedModel(url)).toEqual(bytes.buffer);
  expect(await readPackedModel(url)).toBeNull();
  expect(request).toHaveBeenCalledOnce();
});

it('압축본이 누락되면 원본을 사용하되 마을을 떠난 경우에는 요청을 중단해야 한다', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
  expect(await readPackedModel(url)).toBeNull();
  await expect(readPackedModel(url, AbortSignal.abort('떠남'))).rejects.toBe('떠남');
});
