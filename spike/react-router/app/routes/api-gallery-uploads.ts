import {
  isUploadableArtworkPath,
  storeGalleryArtworkFile,
} from '@/entities/gallery/api/gallery-store';
import {
  hasPhotoFile,
  isUploadablePhotoPath,
  uploadPhotoFile,
} from '@/entities/hero-photo/api/manage-photo-files';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { runJsonRoute } from '@/shared/lib/http/run-json-route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-gallery-uploads';

/** 브라우저가 긴 변 2400px JPEG로 줄여 올립니다. 그보다 훨씬 크면 줄이지 않은 파일입니다. */
const MAX_FILE_BYTES = 15 * 1024 * 1024;

/**
 * 관리자 갤러리에서 줄인 그림과 사진을 받아 R2에 저장합니다.
 *
 * - `kind=artwork`: 비공개 버킷의 `artworks/{id}/full|wall`. 같은 경로면 덮어씁니다(다시 올리기).
 * - `kind=photo`: 공개 버킷의 `photo/{uuid}-photo.jpg`. 공개 파일을 덮어쓰지 않도록 이미 있으면 409입니다.
 *
 * 경로는 서버가 `requestArtworkUploads`·`requestPhotoUploads`로 내준 모양만 받습니다.
 */
export const action = async ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () =>
    runJsonRoute({
      adminOnly: true,
      action: async () => {
        const formData = await request.formData();
        const kind = formData.get('kind');
        const path = formData.get('path');
        const file = formData.get('file');

        if (
          !(file instanceof File) ||
          typeof path !== 'string' ||
          file.type !== 'image/jpeg' ||
          file.size === 0 ||
          file.size > MAX_FILE_BYTES
        ) {
          return createApiErrorResponse('올릴 파일이 올바르지 않아요', 400);
        }

        if (kind === 'artwork' && isUploadableArtworkPath(path)) {
          await storeGalleryArtworkFile(path, file);

          return { path };
        }

        if (kind === 'photo' && isUploadablePhotoPath(path)) {
          if (await hasPhotoFile(path)) return createApiErrorResponse('이미 있는 사진이에요', 409);
          await uploadPhotoFile(path, file);

          return { path };
        }

        return createApiErrorResponse('올릴 경로가 올바르지 않아요', 400);
      },
      errorMessage: '파일을 올리지 못했어요',
    }),
  );
