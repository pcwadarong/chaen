// @vitest-environment node
import { getGalleryCatalogPageData } from '@/views/gallery/model/get-gallery-page-data';

import { routeArgs } from '../test/route-args';

import { loader } from './gallery-hall';

vi.mock('@/views/gallery/model/get-gallery-metadata', () => ({ getGalleryMetadata: vi.fn() }));
vi.mock('@/views/gallery/model/get-gallery-page-data', () => ({
  getGalleryCatalogPageData: vi.fn(),
  getGalleryHallPageData: vi.fn(),
  getGalleryLobbyPageData: vi.fn(),
}));
vi.mock('@/views/gallery/ui/gallery-catalog-page', () => ({ GalleryCatalogPage: vi.fn() }));
vi.mock('@/views/gallery/ui/gallery-hall-page', () => ({ GalleryHallPage: vi.fn() }));
vi.mock('@/views/gallery/ui/gallery-lobby-page', () => ({ GalleryLobbyPage: vi.fn() }));

const load = async (path: string) => {
  const [, locale, , hall] = path.split('?')[0].split('/');
  const args = routeArgs(new Request(`https://chaen.work${path}`), { params: { hall, locale } });

  return Promise.resolve(loader(args)).catch((error: unknown) => error as Response);
};

describe('갤러리 관 주소', () => {
  it.each([
    ['/ko/gallery/whimsical', '/ko/gallery/illustration'],
    ['/ja/gallery/commission?time=morning', '/ja/gallery/commercial?time=morning'],
  ])('예전 주소 %s로 들어오면, 언어와 검색 조건을 지키며 %s로 보내야 한다', async (from, to) => {
    const response = (await load(from)) as Response;

    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe(to);
  });

  it('글로 열었다면, 로비의 관 이름 대신 볼 수 있는 작품만 내려보내야 한다', async () => {
    const catalog = {
      hasOpenHall: true,
      kinds: [{ hallId: 'commission' as const, items: [], name: 'Commercial' }],
    };
    vi.mocked(getGalleryCatalogPageData).mockResolvedValue(catalog);
    const page = await load('/ko/gallery/commercial?reading=1');

    expect(getGalleryCatalogPageData).toHaveBeenCalledWith('ko');
    expect(page).toMatchObject({
      catalog: { ...catalog, initialHallId: 'commission' },
      kind: 'catalog',
    });
    expect(page).not.toHaveProperty('lobby');
  });

  it.each(['unknown', 'constructor'])('없는 관 %s로 들어오면, 404로 답해야 한다', async hall => {
    expect(await load(`/ko/gallery/${hall}`)).toMatchObject({ status: 404 });
  });
});
