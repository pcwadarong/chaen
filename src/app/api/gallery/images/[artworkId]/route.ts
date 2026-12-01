import {
  downloadGalleryArtworkFile,
  downloadGalleryThumbnail,
} from '@/entities/gallery/api/gallery-store';
import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { canViewArtwork } from '@/entities/gallery/lib/gallery-access';
import type { GalleryArtwork } from '@/entities/gallery/model/schema';

type ImageRouteContext = { params: Promise<{ artworkId: string }> };

export const dynamic = 'force-dynamic';

/**
 * 없는 작품과 볼 수 없는 작품을 구분할 수 없도록 같은 응답을 돌려줍니다.
 */
const createNotFoundResponse = () =>
  new Response(null, { headers: { 'Cache-Control': 'private, no-store' }, status: 404 });

/**
 * 요청한 크기의 이미지를 읽습니다. 모르는 크기는 감상용으로 봅니다.
 */
const downloadImage = async (
  artwork: Pick<GalleryArtwork, 'contentType' | 'id'>,
  size: string | null,
) => {
  if (size === 'thumb') return downloadGalleryThumbnail(artwork);

  const file = await downloadGalleryArtworkFile(artwork.id, size === 'wall' ? 'wall' : 'full');

  return file && { contentType: artwork.contentType, file };
};

/**
 * 요청마다 입장 권한을 확인하고 작품 이미지를 전달합니다.
 * 서명 URL은 만료 전까지 누구나 열 수 있어 쓰지 않습니다.
 */
export const GET = async (request: Request, { params }: ImageRouteContext) => {
  const { artworkId } = await params;
  const visitor = await getGalleryVisitor();
  const artwork = visitor.state?.artworks.find(item => item.id === artworkId);

  if (!artwork || !canViewArtwork(visitor, artwork)) return createNotFoundResponse();

  const image = await downloadImage(artwork, new URL(request.url).searchParams.get('size'));
  if (!image) return createNotFoundResponse();

  return new Response(image.file, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': image.contentType,
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, noimageindex',
    },
  });
};
