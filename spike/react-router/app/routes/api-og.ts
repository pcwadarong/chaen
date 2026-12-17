import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { extractEmbedMetaFromHtml, type LinkEmbedData } from '@/shared/lib/markdown/link-embed';
import { OG_API_ERROR_MESSAGE } from '@/shared/lib/seo/og-api-error';
import { normalizeHttpUrl } from '@/shared/lib/url/normalize-http-url';

import type { Route } from './+types/api-og';

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2 * 1024 * 1024;
const REQUEST_HEADERS = {
  accept: 'text/html,application/xhtml+xml',
  'accept-language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
};

/**
 * 앞부분만 읽습니다. 큰 파일의 주소를 넣어 Worker의 메모리(128MB)를 채우지 못하게 합니다.
 * 필요한 정보는 `<head>`에 있어서, 잘린 페이지에서도 대부분 찾을 수 있습니다.
 */
const readStart = async (response: Response) => {
  const reader = response.body?.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (reader && size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader?.cancel();

  return new Blob(chunks).arrayBuffer();
};

/** EUC-KR처럼 UTF-8이 아닌 페이지의 제목이 깨지지 않게 응답이 알려 준 문자 집합으로 읽습니다. */
const decodeHtml = (bytes: ArrayBuffer, contentType: string | null) => {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 2048));
  const charset =
    contentType?.match(/charset="?([\w-]+)/i)?.[1] ??
    head.match(/<meta[^>]+charset="?([\w-]+)/i)?.[1];

  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
};

/**
 * 링크 카드에 쓸 제목, 설명, 그림을 찾습니다.
 *
 * 지금 사이트의 `open-graph-scraper`는 실행 중에 WebAssembly를 컴파일해서 Worker에서 항상 실패합니다.
 * 그래서 Worker의 `fetch`로 읽고, 지금 사이트가 예비로 쓰는 해석 함수를 바로 씁니다.
 */
export const loader = async ({ request }: Route.LoaderArgs) => {
  const url = normalizeHttpUrl(new URL(request.url).searchParams.get('url'));
  if (!url) return createApiErrorResponse(OG_API_ERROR_MESSAGE.invalidUrl, 400);

  let data: LinkEmbedData = {
    description: '',
    favicon: null,
    image: null,
    siteName: new URL(url).hostname,
    title: url,
    url,
  };
  try {
    const response = await fetch(url, {
      headers: REQUEST_HEADERS,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const contentType = response.headers.get('content-type');
    if (contentType && !/\b(html|xhtml\+xml)\b/i.test(contentType)) {
      await response.body?.cancel();
    } else {
      data = extractEmbedMetaFromHtml(url, decodeHtml(await readStart(response), contentType));
    }
  } catch (error) {
    console.error('[api/og] 링크 정보를 읽지 못했습니다.', { error, url });
  }

  return Response.json(data, { headers: { 'Cache-Control': 'public, max-age=86400' } });
};
