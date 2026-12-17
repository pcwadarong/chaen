import ArticlesRoute, { generateMetadata } from '@/app/[locale]/articles/(search)/page';

import ArticlesFirstPageRoute, {
  generateMetadata as generateFirstPageMetadata,
  revalidate,
} from './page';

vi.mock('@/app/[locale]/articles/(search)/page', () => ({
  default: vi.fn(async () => 'articles-route'),
  generateMetadata: vi.fn(async () => ({ title: 'articles' })),
}));

describe('글 목록 첫 페이지(미리 만든 페이지)', () => {
  const params = Promise.resolve({ locale: 'ko' });

  it('검색 조건 없는 목록과 같은 화면을 그려야 한다', async () => {
    await expect(ArticlesFirstPageRoute({ params })).resolves.toBe('articles-route');
    expect(ArticlesRoute).toHaveBeenCalledWith({ params, searchParams: expect.any(Promise) });
    await expect(vi.mocked(ArticlesRoute).mock.calls[0][0].searchParams).resolves.toEqual({});
  });

  it('검색 조건 없는 목록과 같은 메타데이터(정규 주소 포함)를 내야 한다', async () => {
    await expect(generateFirstPageMetadata({ params })).resolves.toEqual({ title: 'articles' });
    await expect(vi.mocked(generateMetadata).mock.calls[0][0].searchParams).resolves.toEqual({});
  });

  it('발행 무효화를 놓쳐도 한 시간 안에는 새 목록으로 다시 만들어져야 한다', () => {
    expect(revalidate).toBe(3600);
  });
});
