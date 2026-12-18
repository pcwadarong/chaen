import { PHOTO_STORAGE_BUCKET } from '@/entities/hero-photo/model/config';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { buildPublicFileUrl } from '@/shared/lib/storage/public-file-url';
import { type FilesObject, resolveFileLocation } from '@/shared/lib/storage/r2-files';

import 'server-only';

/**
 * R2 목록의 한 항목을 관리자 사진 카드에서 바로 쓰는 형태로 바꿉니다.
 */
const toPhotoFileItem = (object: FilesObject, prefix: string): PhotoFileItem => {
  const filePath = object.key.slice(prefix.length);

  return {
    createdAt: object.uploaded.toISOString(),
    fileName: filePath,
    filePath,
    mimeType: object.httpMetadata?.contentType ?? 'application/octet-stream',
    publicUrl: buildPublicFileUrl(PHOTO_STORAGE_BUCKET, filePath),
    size: object.size,
  };
};

/**
 * `photo` 폴더의 모든 사진을 올린 시각 순서대로 조회합니다.
 * R2 목록은 키 이름 순이라, 모두 모은 뒤 올린 시각으로 다시 정렬합니다.
 *
 * @returns 사진 목록. 먼저 올린 사진이 앞
 */
export const listPhotoFiles = async (): Promise<PhotoFileItem[]> => {
  const { bucket, key: prefix } = resolveFileLocation(PHOTO_STORAGE_BUCKET, '');
  const items: PhotoFileItem[] = [];
  let cursor: string | undefined;

  do {
    const page = await bucket.list({ cursor, prefix });
    items.push(
      ...page.objects
        // 하위 폴더의 파일은 메인 사진이 아닙니다.
        .filter(object => !object.key.slice(prefix.length).includes('/'))
        .map(object => toPhotoFileItem(object, prefix)),
    );
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return items.sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) || left.fileName.localeCompare(right.fileName),
  );
};
