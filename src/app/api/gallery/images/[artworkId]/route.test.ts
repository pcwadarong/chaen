/* @vitest-environment node */

import { GET } from '@/app/api/gallery/images/[artworkId]/route';
import { downloadGalleryArtworkFile } from '@/entities/gallery/api/gallery-store';
import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';

vi.mock('@/entities/gallery/api/gallery-store', () => ({ downloadGalleryArtworkFile: vi.fn() }));
vi.mock('@/entities/gallery/api/get-gallery-visitor', () => ({ getGalleryVisitor: vi.fn() }));

const ARTWORK_ID = '11111111-1111-4111-8111-111111111111';

const requestImage = (artworkId = ARTWORK_ID) =>
  GET(new Request('http://localhost/image?size=full'), { params: Promise.resolve({ artworkId }) });

const mockVisitor = (hallId: 'commission' | 'illustration' | null) => {
  vi.mocked(getGalleryVisitor).mockResolvedValue({
    heldTickets: hallId
      ? [
          {
            code: 'ABCDE-FGHJK',
            enabled: true,
            expiresOn: null,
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
          category: '',
          client: '',
          contentType: 'image/webp',
          createdAt: '',
          description: '',
          hallId: 'commission',
          height: 1,
          id: ARTWORK_ID,
          medium: '',
          period: '',
          title: '작품',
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
  });

  it.each([
    ['코드가 없으면', null],
    ['다른 관의 코드만 있으면', 'illustration' as const],
  ])('%s, 파일을 읽지 않고 404를 돌려줘야 한다', async (_label, hallId) => {
    mockVisitor(hallId);

    expect((await requestImage()).status).toBe(404);
    expect(downloadGalleryArtworkFile).not.toHaveBeenCalled();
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
