import { buildReadingHref } from '@/widgets/global-nav/model/build-reading-href';

describe('buildReadingHref', () => {
  it.each([
    ['홈이라면, 글로 보는 홈을', '/', '/?reading=1'],
    ['갤러리라면, 글로 보는 로비를', '/gallery', '/gallery?reading=1'],
    ['원래 글로 열리는 페이지라면, 같은 주소를', '/resume', '/resume'],
  ] as const)('%s 돌려줘야 한다', (_, href, expected) => {
    expect(buildReadingHref(href)).toBe(expected);
  });
});
