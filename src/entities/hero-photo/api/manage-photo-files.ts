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
