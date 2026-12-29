// @vitest-environment node
import { getArticleDetailShellData } from '@/views/articles/model/get-article-detail-page-data';
import type * as ArticlesPageDataModule from '@/views/articles/model/get-articles-page-data';
import { getArticlesPageData } from '@/views/articles/model/get-articles-page-data';
import { getProjectDetailShellData } from '@/views/project/model/get-project-detail-page-data';

import { routeArgs } from '../test/route-args';

import { loader as loadArticle } from './article-detail';
import { loader as loadArticles } from './articles';
import { loader as loadProject } from './project-detail';

vi.mock('@/views/articles/model/get-article-detail-page-data', () => ({
  getArticleDetailArchivePageData: vi.fn(),
  getArticleDetailRelatedArticlesData: vi.fn(),
  getArticleDetailShellData: vi.fn(),
  getArticleTagLabels: vi.fn(),
}));
vi.mock('@/views/project/model/get-project-detail-page-data', () => ({
  getProjectDetailArchivePageData: vi.fn(),
  getProjectDetailShellData: vi.fn(),
}));
vi.mock('@/views/articles/model/get-articles-page-data', async () => ({
  ...(await vi.importActual<typeof ArticlesPageDataModule>(
    '@/views/articles/model/get-articles-page-data',
  )),
  getArticlesPageData: vi.fn(),
}));
vi.mock('@/views/articles/model/get-article-detail-metadata', () => ({
  getArticleDetailMetadata: vi.fn(async () => ({})),
}));
vi.mock('@/views/project/model/get-project-detail-metadata', () => ({
  getProjectDetailMetadata: vi.fn(async () => ({})),
}));
vi.mock('@/i18n/navigation', () => ({ Link: 'a', usePathname: vi.fn(), useRouter: vi.fn() }));
vi.mock('../stored-body.server', () => ({ getBodyHtml: vi.fn() }));

const missing = { availableLocales: [], item: null, resolvedLocale: null };
const request = (path: string) => new Request(`https://chaen.work${path}`);

describe('공개 콘텐츠 라우트의 404', () => {
  it('없는 아티클 주소로 들어오면, 아티클 상세는 404를 던져야 한다', async () => {
    vi.mocked(getArticleDetailShellData).mockResolvedValue(missing);

    await expect(
      loadArticle(
        routeArgs(request('/ko/articles/missing'), { params: { id: 'missing', locale: 'ko' } }),
      ),
    ).rejects.toMatchObject({ init: { status: 404 } });
    expect(getArticleDetailShellData).toHaveBeenCalledWith({
      articleSlug: 'missing',
      locale: 'ko',
    });
  });

  it('없는 프로젝트 주소로 들어오면, 프로젝트 상세는 404를 던져야 한다', async () => {
    vi.mocked(getProjectDetailShellData).mockResolvedValue(missing);

    await expect(
      loadProject(
        routeArgs(request('/ko/project/missing'), { params: { id: 'missing', locale: 'ko' } }),
      ),
    ).rejects.toMatchObject({ init: { status: 404 } });
  });

  it.each(['page=0', 'page=2'])(
    '목록 주소가 ?%s처럼 열 수 없는 페이지면, 글을 조회하지 않고 404를 던져야 한다',
    async search => {
      await expect(
        loadArticles(routeArgs(request(`/ko/articles?${search}`), { params: { locale: 'ko' } })),
      ).rejects.toMatchObject({ init: { status: 404 } });
      expect(getArticlesPageData).not.toHaveBeenCalled();
    },
  );
});
