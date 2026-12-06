/* @vitest-environment node */

import {
  ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME,
  ARTICLES_LIST_QUERY_KEYS,
} from '@/entities/article/model/list-route';

import nextConfig from '../../../../next.config';

describe('글 목록 첫 페이지 주소 규칙', () => {
  it('목록이 읽는 검색 조건이 하나도 없을 때만, 미리 만든 첫 페이지로 보내야 한다', async () => {
    const rewrites = await nextConfig.rewrites?.();
    const beforeFiles = (rewrites && !Array.isArray(rewrites) && rewrites.beforeFiles) || [];
    const rule = beforeFiles.find(({ source }) => source.endsWith('/articles'));

    expect(rule?.destination).toBe(`/:locale${ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME}`);
    expect(rule?.missing?.map(condition => condition.type === 'query' && condition.key)).toEqual([
      ...ARTICLES_LIST_QUERY_KEYS,
    ]);
  });

  it('내부 주소로 바로 들어오면, 같은 글 목록이 두 주소로 보이지 않게 공개 주소로 보내야 한다', async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const rule = redirects.find(({ source }) =>
      source.endsWith(ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME),
    );

    expect(rule?.destination).toBe('/:locale/articles');
  });
});
