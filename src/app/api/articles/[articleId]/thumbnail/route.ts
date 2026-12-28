import { getArticleThumbnail } from '@/entities/article/api/detail/get-article-thumbnail';
import { isNotebookThumbnail } from '@/entities/article/lib/notebook-thumbnail';
import { normalizeImageUrl } from '@/shared/lib/url/normalize-image-url';

type Context = { params: Promise<{ articleId: string }> };

/** 연구 노트가 캔버스에 그릴 수 있도록 공개 글의 대표 사진만 같은 출처에서 전달합니다. */
export const GET = async (request: Request, { params }: Context) => {
  const { articleId } = await params;
  const url = normalizeImageUrl(await getArticleThumbnail(articleId));
  if (url && isNotebookThumbnail(url)) {
    const image = await fetch(url, {
      redirect: 'manual',
      signal: request.signal,
      cache: 'no-store',
    }).catch(() => null);
    const type = image?.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (image?.ok && type && /^image\/(?:webp|png|jpeg|gif|avif)$/.test(type)) {
      return new Response(image.body, {
        headers: {
          'Content-Type': type,
          'Cache-Control': 'private, max-age=300',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    await image?.body?.cancel();
  }
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
};
