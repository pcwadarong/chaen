import { downloadGalleryArtworkFile } from '@/entities/gallery/api/gallery-store';
import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { canViewArtwork } from '@/entities/gallery/lib/gallery-access';

type ImageRouteContext = { params: Promise<{ artworkId: string }> };

export const dynamic = 'force-dynamic';

/** 저장소가 서울에 있어, 기본값인 미국에서 실행하면 호출마다 태평양을 왕복합니다. */
export const preferredRegion = 'icn1';

/**
 * 없는 작품과 볼 수 없는 작품을 구분할 수 없도록 같은 응답을 돌려줍니다.
 */
const createNotFoundResponse = () =>
  new Response(null, { headers: { 'Cache-Control': 'private, no-store' }, status: 404 });

/**
 * 요청마다 입장 권한을 확인하고 작품 이미지를 전달합니다.
 * 서명 URL은 만료 전까지 누구나 열 수 있어 쓰지 않습니다.
 */
export const GET = async (request: Request, { params }: ImageRouteContext) => {
  const { artworkId } = await params;
  const visitor = await getGalleryVisitor();
  const artwork = visitor.state?.artworks.find(item => item.id === artworkId);

  if (!artwork || !canViewArtwork(visitor, artwork)) return createNotFoundResponse();

  const size = new URL(request.url).searchParams.get('size') === 'wall' ? 'wall' : 'full';
  const file = await downloadGalleryArtworkFile(artwork.id, size);
  if (!file) return createNotFoundResponse();

  return new Response(file, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': artwork.contentType,
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, noimageindex',
    },
  });
};
