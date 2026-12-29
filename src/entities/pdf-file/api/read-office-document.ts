import { createHash } from 'node:crypto';

import { env } from 'cloudflare:workers';

import { createFileResponse } from '@/shared/lib/storage/r2-files';

import 'server-only';

/** 해시와 파일명만 허용해 다른 폴더의 객체나 회사 코드 원문을 목록에 넣으면 전체 열람을 막습니다. */
const isDocumentIndex = (value: unknown): value is Record<string, string> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length > 0 &&
    entries.every(
      ([hash, name]) =>
        /^[a-f0-9]{64}$/.test(hash) &&
        typeof name === 'string' &&
        /^[a-zA-Z0-9_-]{1,100}\.pdf$/.test(name),
    )
  );
};

/**
 * 회사별 이력서는 공개 PDF 목록과 별도로 관리합니다. 권한을 거두면 다음 요청부터 막히도록
 * 코드 해시와 파일명 목록을 매번 비공개 버킷에서 읽습니다. 원문 코드는 저장하지 않습니다.
 *
 * @returns 코드가 다르면 403, 설정이 없거나 파일을 읽지 못하면 503, 성공하면 PDF 응답
 */
export const readOfficeDocument = async (code: string): Promise<Response | 403 | 503> => {
  if (!/^[a-zA-Z0-9_-]{16,64}$/.test(code)) return 403;

  const index = await env.FILES_PRIVATE.get('office/documents.json');
  if (!index || index.size > 64 * 1024) return 503;
  const files: unknown = JSON.parse(await index.text());
  if (!isDocumentIndex(files)) return 503;

  const digest = createHash('sha256').update(code).digest('hex');
  if (!Object.hasOwn(files, digest)) return 403;

  const document = await env.FILES_PRIVATE.get(`office/${files[digest]}`);
  if (!document?.size || document.httpMetadata?.contentType !== 'application/pdf') return 503;
  return createFileResponse(document, { downloadFileName: 'resume.pdf' });
};
