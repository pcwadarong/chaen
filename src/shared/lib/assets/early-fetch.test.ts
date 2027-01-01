// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import { startFetch, takeFetch } from '@/shared/lib/assets/early-fetch';

afterEach(() => vi.unstubAllGlobals());

it('아직 받는 중인 파일을 쓰려 하면, 다시 요청하지 않고 그 응답을 이어받아야 한다', async () => {
  let arrive!: (response: Response) => void;
  const request = vi.fn(() => new Promise<Response>(resolve => (arrive = resolve)));
  vi.stubGlobal('fetch', request);
  startFetch('/a.glb', 'low');
  startFetch('/a.glb', 'low');
  const taken = takeFetch('/a.glb');
  const response = new Response('a');
  arrive(response);

  expect(await taken).toBe(response);
  expect(request).toHaveBeenCalledExactlyOnceWith('/a.glb', {
    priority: 'low',
    signal: expect.any(AbortSignal),
  });
});

it('한 번 넘긴 응답은 본문을 다시 읽을 수 없으므로, 다음에는 새로 받아야 한다', async () => {
  const request = vi.fn(async () => new Response('b'));
  vi.stubGlobal('fetch', request);
  startFetch('/b.glb');
  const first = await takeFetch('/b.glb');
  expect(await takeFetch('/b.glb')).not.toBe(first);
  expect(request).toHaveBeenCalledTimes(2);
});

it('먼저 받던 연결이 끊겼다면, 장면을 포기하지 않고 새로 받아야 한다', async () => {
  const response = new Response('c');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValueOnce(new TypeError('끊김')).mockResolvedValueOnce(response),
  );
  startFetch('/c.glb');
  expect(await takeFetch('/c.glb')).toBe(response);
});

it('받는 동안 장면을 떠났다면, 새로 요청하지 않고 떠난 이유로 끝나야 한다', async () => {
  const request = vi.fn().mockRejectedValue(new TypeError('끊김'));
  vi.stubGlobal('fetch', request);
  startFetch('/d.glb');
  await expect(takeFetch('/d.glb', AbortSignal.abort('떠남'))).rejects.toBe('떠남');
  expect(request).toHaveBeenCalledTimes(1);
});

it('미리 받는 도중에 장면을 떠나면, 응답을 기다리거나 남은 본문을 받지 않고 바로 끝나야 한다', async () => {
  const signals: AbortSignal[] = [];
  const request = vi.fn((_: string, { signal }: { signal: AbortSignal }) => {
    signals.push(signal);
    return new Promise<Response>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
      if (signals.length === 2) resolve(new Response('본문은 아직 오는 중'));
    });
  });
  vi.stubGlobal('fetch', request);
  const waiting = new AbortController();
  startFetch('/e.glb');
  const taken = takeFetch('/e.glb', waiting.signal);
  waiting.abort('떠남');
  await expect(taken).rejects.toBe('떠남');

  const reading = new AbortController();
  startFetch('/f.glb');
  await takeFetch('/f.glb', reading.signal);
  expect(signals[1].aborted).toBe(false);
  reading.abort('떠남');
  expect(signals[1].aborted).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
});
