import { buildReadingHref, findReadingHref } from '@/entities/scene/model/site-menu';

describe('buildReadingHref', () => {
  it.each([
    ['홈이라면, 글로 보는 홈을', '/', '/?reading=1'],
    ['갤러리라면, 글로 보는 로비를', '/gallery', '/gallery?reading=1'],
    ['원래 글로 열리는 페이지라면, 같은 주소를', '/resume', '/resume'],
  ] as const)('%s 돌려줘야 한다', (_, href, expected) => {
    expect(buildReadingHref(href)).toBe(expected);
  });
});

describe('findReadingHref', () => {
  it.each([
    ['articles', '/project', '/articles'],
    ['guest', '/', '/guest'],
    ['project', '/', '/project'],
    ['resume', '/', '/resume'],
    ['gallery', '/', '/gallery?reading=1'],
    [null, '/project', '/project'],
    [null, '/', '/?reading=1'],
    ['https://example.com', '/', '/?reading=1'],
  ])('`from`이 %s이고 짝이 %s라면, %s를 찾아야 한다', (from, page, expected) => {
    expect(findReadingHref(from, page)).toBe(expected);
  });
});
