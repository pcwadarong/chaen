import { readOfficeDocument } from '@/entities/pdf-file/api/read-office-document';

import type { Route } from './+types/api-office-document';

/** 코드, 파일 이름, 저장소 오류를 실패 응답이나 공유 캐시에 남기지 않습니다. */
const deny = (status: number) =>
  new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Content-Length가 없는 요청도 최대 512바이트까지만 읽고 코드 이외의 필드는 사용하지 않습니다. */
const readCode = async (request: Request) => {
  if (
    request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json'
  )
    return '';
  const reader = request.body?.getReader();
  if (!reader) return '';
  const bytes = new Uint8Array(512);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.byteLength > bytes.length) {
      await reader.cancel();
      return '';
    }
    bytes.set(value, length);
    length += value.byteLength;
  }
  const body: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
  return body && typeof body === 'object' && 'code' in body && typeof body.code === 'string'
    ? body.code.trim()
    : '';
};

/** 비공개 PDF 읽기에만 쓰는 POST입니다. URL에 코드를 싣거나 방문자별 응답을 저장하지 않습니다. */
export const action = async ({ request }: Route.ActionArgs) => {
  if (request.method !== 'POST') return deny(405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return deny(403);
  const code = await readCode(request).catch(() => '');
  if (!code) return deny(403);
  try {
    const result = await readOfficeDocument(code);
    return typeof result === 'number' ? deny(result) : result;
  } catch {
    return deny(503);
  }
};
