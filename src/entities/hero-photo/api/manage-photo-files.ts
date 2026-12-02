import { PHOTO_STORAGE_BUCKET } from '@/entities/hero-photo/model/config';
import { createUniqueStorageFileName } from '@/shared/lib/storage/create-unique-storage-file-name';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

/**
 * 브라우저가 사진을 저장소에 바로 올릴 수 있는 일회용 업로드 주소를 만듭니다.
 */
export const createPhotoUploadTargets = async (count: number) => {
  const storage = createServiceRoleSupabaseClient().storage.from(PHOTO_STORAGE_BUCKET);

  return Promise.all(
    Array.from({ length: count }, async () => {
      const { data, error } = await storage.createSignedUploadUrl(
        createUniqueStorageFileName('photo.jpg'),
      );
      if (error) throw new Error(`[photo-file] 업로드 주소 생성 실패: ${error.message}`);

      return { path: data.path, token: data.token };
    }),
  );
};

/**
 * 여러 사진 파일을 한 번에 지웁니다.
 */
export const deletePhotoFiles = async (filePaths: string[]) => {
  const { error } = await createServiceRoleSupabaseClient()
    .storage.from(PHOTO_STORAGE_BUCKET)
    .remove(filePaths);

  if (error) throw new Error(`[photo-file] 사진 삭제 실패: ${error.message}`);
};

/**
 * 공개 저장소의 사진을 읽습니다.
 */
export const downloadPhotoFile = async (filePath: string): Promise<Blob> => {
  const { data, error } = await createServiceRoleSupabaseClient()
    .storage.from(PHOTO_STORAGE_BUCKET)
    .download(filePath);

  if (error) throw new Error(`[photo-file] 사진 조회 실패: ${error.message}`);

  return data;
};

/**
 * 사진을 공개 저장소에 올립니다. 올리면 주소를 아는 사람은 누구나 볼 수 있습니다.
 * `upsert`이면 같은 이름의 파일을 덮어쓰고, 아니면 이미 있을 때 실패합니다.
 */
export const uploadPhotoFile = async (filePath: string, file: Blob, { upsert = false } = {}) => {
  const { error } = await createServiceRoleSupabaseClient()
    .storage.from(PHOTO_STORAGE_BUCKET)
    .upload(filePath, file, { contentType: file.type, upsert });

  if (error) throw new Error(`[photo-file] 사진 저장 실패: ${error.message}`);
};
