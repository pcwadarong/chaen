// @vitest-environment node
import { redirectLocalizedAdmin, redirectToLocale } from './locale-request';

const request = (path: string, cookie = '') =>
  new Request(`https://chaen.work${path}`, { headers: { Cookie: cookie } });

describe('redirectToLocale', () => {
  it.each([
    ['마지막에 본 언어가 있으면 그 언어로', 'NEXT_LOCALE=ja', '/ja'],
    ['언어 쿠키가 없으면 기본 언어로', '', '/ko'],
    ['언어 쿠키가 잘못되면 기본 언어로', 'NEXT_LOCALE=jp', '/ko'],
  ])('언어 없는 첫 주소로 들어오고 %s 보내야 한다', (_condition, cookie, location) => {
    const response = redirectToLocale(request('/', cookie));

    expect(response?.status).toBe(307);
    expect(response?.headers.get('Location')).toBe(location);
  });

  it('언어 없는 화면 주소로 들어오면, 경로와 검색어를 지킨 채 언어만 붙여야 한다', () => {
    expect(redirectToLocale(request('/articles?q=react'))?.headers.get('Location')).toBe(
      '/ko/articles?q=react',
    );
  });

  it.each(['/en/resume', '/favicon.ico'])('%s 주소는 다른 곳으로 보내지 않아야 한다', path => {
    expect(redirectToLocale(request(path))).toBeNull();
  });
});

describe('redirectLocalizedAdmin', () => {
  it('언어가 붙은 관리자 주소로 들어오면, 언어를 뺀 관리자 주소로 보내야 한다', () => {
    expect(
      redirectLocalizedAdmin(request('/ko/admin/content?page=2'))?.headers.get('Location'),
    ).toBe('/admin/content?page=2');
  });
});
