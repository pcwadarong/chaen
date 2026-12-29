// @vitest-environment node
import { cookies, headers, runWithRequest } from '@/shared/lib/http/request-context';

const request = new Request('https://chaen.work/ko', {
  headers: { cookie: 'pass=a%3Db; theme=dark', 'x-test': '1' },
});

describe('request context', () => {
  it('처리 중인 요청의 헤더와 쿠키를 읽는다', async () => {
    await runWithRequest(request, async () => {
      expect((await headers()).get('x-test')).toBe('1');
      expect((await cookies()).get('pass')?.value).toBe('a=b');

      return new Response();
    });
  });

  it('심은 쿠키를 응답의 Set-Cookie로 붙인다', async () => {
    const response = await runWithRequest(request, async () => {
      (await cookies()).set({ httpOnly: true, maxAge: 60, name: 'pass', path: '/', value: 'x y' });

      return new Response('본문', { status: 201 });
    });

    expect(response.status).toBe(201);
    expect(response.headers.getSetCookie()).toEqual(['pass=x%20y; Max-Age=60; Path=/; HttpOnly']);
  });

  it('요청 밖에서 읽으면 오류를 낸다', async () => {
    await expect(headers()).rejects.toThrow('요청을 처리하는 동안에만');
  });
});
