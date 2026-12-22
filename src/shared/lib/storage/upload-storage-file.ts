import { buildPublicFileUrl } from '@/shared/lib/storage/public-file-url';
import { isPublicFileLocation, resolveFileLocation } from '@/shared/lib/storage/r2-files';
import type { StorageBucket } from '@/shared/lib/storage/storage-path';

import 'server-only';

type UploadStorageFileOptions = {
  bucketName: StorageBucket;
  contentType: string;
  errorPrefix: string;
  errorSubject?: string;
  file: Blob;
  filePath: string;
};

type UploadStorageFileOptionsWithPublicUrl = UploadStorageFileOptions & {
  includePublicUrl: true;
};

/**
 * 파일을 R2에 저장하고, 필요하면 공개 주소도 함께 돌려줍니다.
 * 같은 경로가 있으면 덮어씁니다. 새 파일은 호출하는 쪽이 겹치지 않는 이름을 만들어 넘깁니다.
 *
 * @param options.bucketName - 옛 Supabase 버킷 이름. 어느 R2 버킷에 둘지는 `resolveFileLocation`이 정합니다
 * @param options.filePath - 버킷 안 경로
 * @param options.includePublicUrl - 공개 주소가 필요하면 true. 비공개 위치면 저장하기 전에 오류를 던집니다
 * @returns 저장한 경로와, 요청했으면 공개 주소
 * @throws 저장에 실패하면 `[errorPrefix] {errorSubject} 업로드 실패` 오류
 */
export function uploadStorageFile(
  options: UploadStorageFileOptionsWithPublicUrl,
): Promise<{ filePath: string; publicUrl: string }>;

export function uploadStorageFile(
  options: UploadStorageFileOptions & { includePublicUrl?: false },
): Promise<{ filePath: string }>;

export async function uploadStorageFile({
  bucketName,
  contentType,
  errorPrefix,
  errorSubject = '파일',
  file,
  filePath,
  includePublicUrl = false,
}: UploadStorageFileOptions & { includePublicUrl?: boolean }): Promise<{
  filePath: string;
  publicUrl?: string;
}> {
  const isPublic = isPublicFileLocation(bucketName, filePath);
  // 공개 주소를 돌려주겠다고 하고 비공개 버킷에 두면 주소가 열리지 않습니다. 저장 전에 막습니다.
  if (includePublicUrl && !isPublic) {
    throw new Error(`[${errorPrefix}] ${bucketName}/${filePath}는 공개 주소가 없는 위치입니다.`);
  }

  const { bucket, key } = resolveFileLocation(bucketName, filePath);
  try {
    await bucket.put(key, file, { httpMetadata: { contentType } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[${errorPrefix}] ${errorSubject} 업로드 실패: ${message}`);
  }

  return includePublicUrl
    ? { filePath, publicUrl: buildPublicFileUrl(bucketName, filePath) }
    : { filePath };
}
