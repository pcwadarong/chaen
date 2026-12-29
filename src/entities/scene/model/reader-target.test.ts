// @vitest-environment node
import {
  formatReaderTarget,
  parseReaderTarget,
  readerTargetFromLink,
} from '@/entities/scene/model/reader-target';

describe('창에서 읽을 것을 적는 주소', () => {
  it.each(['resume', 'articles/morning', 'project/눈싸움'])(
    '%s를 읽고 다시 적으면 같은 값이어야 한다',
    value => {
      const target = parseReaderTarget(value);
      expect(target && formatReaderTarget(target)).toBe(value);
    },
  );

  it.each([null, '', 'articles', 'articles/', 'admin/1', 'articles/a/b'])(
    '알 수 없는 값(%s)이면 아무것도 열지 않아야 한다',
    value => expect(parseReaderTarget(value)).toBeNull(),
  );

  it('이 사이트의 글과 프로젝트 링크만 같은 창에서 열 수 있어야 한다', () => {
    const origin = 'https://chaen.work';
    expect(readerTargetFromLink(`${origin}/ko/articles/morning#top`, origin)).toEqual({
      kind: 'articles',
      slug: 'morning',
    });
    expect(readerTargetFromLink(`${origin}/project/%EB%88%88`, origin)).toEqual({
      kind: 'project',
      slug: '눈',
    });
    for (const href of [
      `${origin}/ko/articles`,
      `${origin}/ko/articles/tag/react`,
      `${origin}/ko/articles/%E0%A4%A`,
      'https://example.com/ko/articles/morning',
      'mailto:hello@example.com',
    ])
      expect(readerTargetFromLink(href, origin)).toBeNull();
  });
});
