// @vitest-environment node
import {
  getArticleDetailRelatedArticlesData,
  getArticleDetailShellData,
  getArticleTagLabels,
} from '@/views/articles/model/get-article-detail-page-data';
import {
  getProjectDetailArchivePageData,
  getProjectDetailShellData,
} from '@/views/project/model/get-project-detail-page-data';

import { getBodyHtml } from '../stored-body.server';
import { routeArgs } from '../test/route-args';

import { loader } from './api-reader';

vi.mock('@/views/articles/model/get-article-detail-page-data', () => ({
  getArticleDetailShellData: vi.fn(),
  getArticleTagLabels: vi.fn(),
  getArticleDetailRelatedArticlesData: vi.fn(),
}));
vi.mock('@/views/project/model/get-project-detail-page-data', () => ({
  getProjectDetailShellData: vi.fn(),
  getProjectDetailArchivePageData: vi.fn(),
}));
vi.mock('../stored-body.server', () => ({ getBodyHtml: vi.fn(async () => '<p>본문</p>') }));

const item = {
  id: 'a',
  title: '그림',
  slug: 'art',
  content: '원문',
  description: '그림 소개',
  created_at: '2026-01-01',
  publish_at: '2026-01-02',
  thumbnail_url: null,
};
const locales = { availableLocales: [], resolvedLocale: 'ko' };
/** 3D에서 문서를 열 때 보내는 공개 본문 요청입니다. */
const read = (kind: string) =>
  loader(routeArgs(new Request('https://chaen.work/api/reader?locale=ko&slug=art&kind=' + kind)));
beforeEach(() => vi.clearAllMocks());
it('블로그 본문에는 상세 화면의 태그와 조회수, 관련 글이 있고 원문을 중복 전송하지 않아야 한다', async () => {
  vi.mocked(getArticleDetailShellData).mockResolvedValue({
    ...locales,
    item: { ...item, tags: ['color'], view_count: 12 },
  });
  vi.mocked(getArticleTagLabels).mockResolvedValue(['색']);
  vi.mocked(getArticleDetailRelatedArticlesData).mockResolvedValue([]);
  const response = await read('articles');
  expect(await response.json()).toMatchObject({
    kind: 'articles',
    item: { content: null, view_count: 12, description: '그림 소개' },
    html: '<p>본문</p>',
    tagLabels: ['색'],
    relatedArticles: [],
  });
});
it('프로젝트를 열 때는 외부 링크와 이전·다음 프로젝트를 본문과 함께 제공해야 한다', async () => {
  vi.mocked(getProjectDetailShellData).mockResolvedValue({
    ...locales,
    item: { ...item, website_url: 'https://example.org' },
  });
  vi.mocked(getProjectDetailArchivePageData).mockResolvedValue({
    items: [{ ...item, id: 'b', slug: 'prev' }, item, { ...item, id: 'c', slug: 'next' }],
    nextCursor: null,
  });
  const response = await read('project');
  expect(await response.json()).toMatchObject({
    kind: 'project',
    item: { content: null, website_url: 'https://example.org' },
    html: '<p>본문</p>',
    archivePage: { items: [{ slug: 'prev' }, { slug: 'art' }, { slug: 'next' }] },
  });
});
it('미발행 문서는 본문과 연관 자료를 조회하기 전에 404를 반환해야 한다', async () => {
  vi.mocked(getProjectDetailShellData).mockResolvedValue({
    ...locales,
    item: { ...item, publish_at: null },
  });
  expect((await read('project')).status).toBe(404);
  expect(getBodyHtml).not.toHaveBeenCalled();
  expect(getProjectDetailArchivePageData).not.toHaveBeenCalled();
});
