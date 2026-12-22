import { PHOTO_STORAGE_BUCKET } from '@/entities/hero-photo/model/config';
import { createUniqueStorageFileName } from '@/shared/lib/storage/create-unique-storage-file-name';
import { resolveFileLocation } from '@/shared/lib/storage/r2-files';

import 'server-only';

/** 브라우저가 올릴 수 있는 사진 이름입니다. `createPhotoUploadTargets`가 만드는 모양과 같습니다. */
const UPLOADABLE_PHOTO_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-photo\.jpg$/;

/**
 * 사진 파일이 놓이는 공개 버킷과 키입니다.
 */
const locatePhoto = (filePath: string) => resolveFileLocation(PHOTO_STORAGE_BUCKET, filePath);

/**
 * 사진마다 겹치지 않는 이름을 만듭니다. 파일은 브라우저가 `/api/gallery/uploads`로 올립니다.
 */
export const createPhotoUploadTargets = (count: number) =>
  Array.from({ length: count }, () => ({ path: createUniqueStorageFileName('photo.jpg') }));

/**
 * 브라우저가 올리려는 이름이 서버가 내준 사진 이름 모양인지 확인합니다.
 *
 * @param path - 사진 이름
 * @returns `{uuid}-photo.jpg`이면 true
 */
export const isUploadablePhotoPath = (path: string) => UPLOADABLE_PHOTO_PATH.test(path);

/**
 * 여러 사진 파일을 한 번에 지웁니다.
 */
export const deletePhotoFiles = async (filePaths: string[]) => {
  const keys = filePaths.map(filePath => locatePhoto(filePath).key);

  try {
    await locatePhoto('').bucket.delete(keys);
  } catch (error) {
    throw new Error(`[photo-file] 사진 삭제 실패: ${(error as Error).message}`, { cause: error });
  }
};

/**
 * 공개 버킷의 사진을 읽습니다.
 *
 * @param filePath - 사진 이름
 * @returns 사진 파일. 없으면 예외
 */
export const downloadPhotoFile = async (filePath: string): Promise<Blob> => {
  const { bucket, key } = locatePhoto(filePath);
  const object = await bucket.get(key);
  if (!object) throw new Error(`[photo-file] 사진 조회 실패: ${filePath} 없음`);

  return new Blob([await object.arrayBuffer()], {
    type: object.httpMetadata?.contentType ?? 'image/jpeg',
  });
};

/**
 * 사진이 공개 버킷에 있는지 확인합니다.
 *
 * @param filePath - 사진 이름
 * @returns 있으면 true
 */
export const hasPhotoFile = async (filePath: string): Promise<boolean> => {
  const { bucket, key } = locatePhoto(filePath);

  return Boolean(await bucket.head(key));
};

/**
 * 사진을 공개 버킷에 올립니다. 올리면 주소를 아는 사람은 누구나 볼 수 있습니다.
 * 같은 이름이 있으면 덮어씁니다. 새 사진은 호출부가 `hasPhotoFile`로 먼저 확인합니다.
 */
export const uploadPhotoFile = async (filePath: string, file: Blob) => {
  const { bucket, key } = locatePhoto(filePath);

  try {
    await bucket.put(key, file, { httpMetadata: { contentType: file.type || 'image/jpeg' } });
  } catch (error) {
    throw new Error(`[photo-file] 사진 저장 실패: ${(error as Error).message}`, { cause: error });
  }
};
