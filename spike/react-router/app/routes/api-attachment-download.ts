import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { createFileResponse, resolveFileLocation } from '@/shared/lib/storage/r2-files';
import { isEditorContentStorageBucket } from '@/shared/lib/storage/storage-path';

import type { Route } from './+types/api-attachment-download';

const ATTACHMENT_DOWNLOAD_NOT_FOUND_MESSAGE = 'Not Found';
const ATTACHMENT_DOWNLOAD_INVALID_REQUEST_MESSAGE = 'Invalid attachment download request';

/**
 * 다운로드 요청 path가 editor attachment 경로 규칙을 따르는지 검증합니다.
 *
 * @param filePath 다운로드 요청에 포함된 storage object path입니다.
 * @returns 허용 가능한 attachment 경로인지 여부를 반환합니다.
 */
const isAllowedAttachmentPath = (filePath: string) => {
  if (filePath.startsWith('/')) return false;

  const segments = filePath.split('/');
  const [firstSegment, ...restSegments] = segments;

  if (firstSegment !== 'attachments' || restSegments.length === 0) {
    return false;
  }

  return segments.every(segment => segment.length > 0 && segment !== '.' && segment !== '..');
};

/**
 * 첨부 파일을 R2에서 읽어, 요청한 파일 이름으로 저장 창이 뜨게 보냅니다.
 */
export const loader = async ({ request }: Route.LoaderArgs) => {
  const requestUrl = new URL(request.url);
  const bucketName = requestUrl.searchParams.get('bucket')?.trim();
  const filePath = requestUrl.searchParams.get('path')?.trim();
  const fileName = requestUrl.searchParams.get('fileName')?.trim();

  if (
    !bucketName ||
    !isEditorContentStorageBucket(bucketName) ||
    !filePath ||
    !fileName ||
    !isAllowedAttachmentPath(filePath)
  ) {
    return createApiErrorResponse(ATTACHMENT_DOWNLOAD_INVALID_REQUEST_MESSAGE, 400);
  }

  const { bucket, key } = resolveFileLocation(bucketName, filePath);
  const object = await bucket.get(key);
  if (!object) {
    return createApiErrorResponse(ATTACHMENT_DOWNLOAD_NOT_FOUND_MESSAGE, 404);
  }

  return createFileResponse(object, { downloadFileName: fileName });
};
