// @vitest-environment node
import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryState, GalleryTicket } from '@/entities/gallery/model/schema';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import { getGalleryCatalogPageData } from '@/views/gallery/model/get-gallery-page-data';

vi.mock('@/entities/gallery/api/get-gallery-visitor', () => ({ getGalleryVisitor: vi.fn() }));
vi.mock('@/entities/hero-photo/api/list-photo-files', () => ({ listPhotoFiles: vi.fn() }));
vi.mock('@/entities/hero-photo/api/get-photo-aspect', () => ({ getPhotoAspect: async () => 1.5 }));

const buildArtwork = (hallId: GalleryHallId, id: string): GalleryState['artworks'][number] => ({
  contentType: 'image/webp',
  createdAt: '2026-01-01T00:00:00.000Z',
  description: '',
  hallId,
  height: 100,
  id,
  period: '',
  title: `${hallId} 작품`,
  translations: {},
  width: 200,
});

/** 모든 관이 켜져 있고 관마다 작품이 하나씩 있습니다. */
const buildState = (isPhotoPublic: boolean): GalleryState => ({
  ...createEmptyGalleryState(),
  artworks: [buildArtwork('illustration', 'i1'), buildArtwork('commission', 'c1')],
  halls: {
    commission: { enabled: true },
    illustration: { enabled: true },
    photo: { enabled: true, isPublic: isPhotoPublic },
    portfolio: { enabled: true },
  },
});

const ticketFor = (hallId: GalleryHallId) =>
  ({ grants: [{ artworkIds: null, hallId }] }) as unknown as GalleryTicket;

const visit = (isPhotoPublic: boolean, heldTickets: GalleryTicket[] = []) =>
  vi
    .mocked(getGalleryVisitor)
    .mockResolvedValue({ heldTickets, isAdmin: false, state: buildState(isPhotoPublic) });

describe('getGalleryCatalogPageData', () => {
  beforeEach(() => {
    vi.mocked(listPhotoFiles).mockResolvedValue([
      { fileName: 'a.jpg', filePath: 'a.jpg', publicUrl: '/a.jpg' },
    ] as Awaited<ReturnType<typeof listPhotoFiles>>);
  });

  it('코드 하나로 한 종류만 열었다면, 다른 종류는 이름도 없어야 한다', async () => {
    visit(false, [ticketFor('commission')]);
    const catalog = await getGalleryCatalogPageData('ko');

    expect(catalog.kinds.map(({ name }) => name)).toEqual(['Commercial']);
    expect(JSON.stringify(catalog)).not.toMatch(/illust|photo/i);
  });

  it('사진만 공개했다면, 코드가 없어도 사진만 보여야 한다', async () => {
    visit(true);

    expect((await getGalleryCatalogPageData('ko')).kinds).toMatchObject([
      { items: [{ id: 'a.jpg' }], name: 'Photo' },
    ]);
  });

  it('여러 종류를 볼 수 있다면, 사진과 일러스트와 커머셜 순서여야 한다', async () => {
    visit(true, [ticketFor('commission'), ticketFor('illustration')]);

    expect((await getGalleryCatalogPageData('ko')).kinds.map(({ name }) => name)).toEqual([
      'Photo',
      'Illust',
      'Commercial',
    ]);
  });

  it('연 것이 하나도 없다면, 아무 종류도 내려보내지 않아야 한다', async () => {
    visit(false);

    expect(await getGalleryCatalogPageData('ko')).toEqual({ hasOpenHall: false, kinds: [] });
  });
});
