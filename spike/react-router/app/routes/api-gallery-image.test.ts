/* @vitest-environment node */

import {
  downloadGalleryArtworkFile,
  downloadGalleryThumbnail,
} from '@/entities/gallery/api/gallery-store';
import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';

import { routeArgs } from '../test/route-args';

import { loader } from './api-gallery-image';

vi.mock('@/entities/gallery/api/gallery-store', () => ({
  downloadGalleryArtworkFile: vi.fn(),
  downloadGalleryThumbnail: vi.fn(),
}));
vi.mock('@/entities/gallery/api/get-gallery-visitor', () => ({ getGalleryVisitor: vi.fn() }));

const ARTWORK_ID = '11111111-1111-4111-8111-111111111111';

const requestImage = (artworkId = ARTWORK_ID, size = 'full') =>
  loader(
    routeArgs(new Request(`http://localhost/image?size=${size}`), {
      params: { artworkId },
    }),
  );

const mockVisitor = (hallId: 'commission' | 'illustration' | null) => {
  vi.mocked(getGalleryVisitor).mockResolvedValue({
    heldTickets: hallId
      ? [
          {
            code: 'ABCDE-FGHJK',
            documents: null,
            enabled: true,
            expiresOn: null,
            expiresTime: null,
            grants: [{ artworkIds: null, hallId }],
            id: ARTWORK_ID,
            label: '',
            passSecret: '',
          },
        ]
      : [],
    isAdmin: false,
    state: {
      ...createEmptyGalleryState(),
      artworks: [
        {
          contentType: 'image/webp',
          createdAt: '',
          description: '',
          hallId: 'commission',
          height: 1,
          id: ARTWORK_ID,
          period: '',
          title: '작품',
          translations: {},
          width: 1,
        },
      ],
    },
  });
};

describe('api/gallery/images route', () => {
  beforeEach(() => {
    vi.mocked(downloadGalleryArtworkFile)
      .mockReset()
      .mockResolvedValue(new Blob(['image']));
    vi.mocked(downloadGalleryThumbnail)
      .mockReset()
      .mockResolvedValue({ contentType: 'image/webp', file: new Blob(['thumb']) });
  });

  it.each([
    ['코드가 없으면', null],
    ['다른 관의 코드만 있으면', 'illustration' as const],
  ])('%s, 파일을 읽지 않고 404를 돌려줘야 한다', async (_label, hallId) => {
    mockVisitor(hallId);

    expect((await requestImage()).status).toBe(404);
    expect(downloadGalleryArtworkFile).not.toHaveBeenCalled();
  });

  it.each([
    ['코드가 없으면', null],
    ['다른 관의 코드만 있으면', 'illustration' as const],
  ])('%s, 작은 이미지도 만들지 않고 404를 돌려줘야 한다', async (_label, hallId) => {
    mockVisitor(hallId);

    expect((await requestImage(ARTWORK_ID, 'thumb')).status).toBe(404);
    expect(downloadGalleryThumbnail).not.toHaveBeenCalled();
  });

  it('볼 수 있는 작품의 작은 이미지를 요청하면, 캐시에 남지 않게 돌려줘야 한다', async () => {
    mockVisitor('commission');
    const response = await requestImage(ARTWORK_ID, 'thumb');

    expect(await response.text()).toBe('thumb');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('없는 작품이면, 권한이 없을 때와 같은 404를 돌려줘야 한다', async () => {
    mockVisitor('commission');

    expect((await requestImage('unknown')).status).toBe(404);
  });

  it('볼 수 있는 작품이면, 어떤 캐시에도 남지 않는 이미지를 돌려줘야 한다', async () => {
    mockVisitor('commission');
    const response = await requestImage();

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Content-Type')).toBe('image/webp');
  });
});
