import { randomUUID } from 'node:crypto';

import {
  removeGalleryArtworkFiles,
  updateGalleryState,
  uploadGalleryArtworkFiles,
} from '@/entities/gallery/api/gallery-store';
import { type GalleryArtwork, galleryArtworkSchema } from '@/entities/gallery/model/schema';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { runJsonRoute } from '@/shared/lib/http/run-json-route';

const MAX_FILE_BYTES = 4 * 1024 * 1024;

/**
 * 관리자가 올린 작품을 비공개 버킷과 전시 목록에 추가합니다.
 */
export const POST = async (request: Request) =>
  runJsonRoute({
    adminOnly: true,
    action: async () => {
      const formData = await request.formData();
      const full = formData.get('full');
      const wall = formData.get('wall');

      if (!(full instanceof File) || !(wall instanceof File) || full.type !== wall.type) {
        return createApiErrorResponse('이미지 파일이 올바르지 않습니다.', 400);
      }

      if (full.size + wall.size > MAX_FILE_BYTES) {
        return createApiErrorResponse('이미지가 너무 큽니다.', 413);
      }

      const parsed = galleryArtworkSchema.safeParse({
        category: '',
        client: '',
        contentType: full.type,
        createdAt: new Date().toISOString(),
        description: '',
        hallId: formData.get('hallId'),
        height: Number(formData.get('height')),
        id: randomUUID(),
        medium: '',
        period: '',
        title: formData.get('title'),
        width: Number(formData.get('width')),
      } satisfies Record<keyof GalleryArtwork, unknown>);

      if (!parsed.success) return createApiErrorResponse('작품 정보가 올바르지 않습니다.', 400);

      const artwork = parsed.data;
      await uploadGalleryArtworkFiles(artwork, { full, wall });

      try {
        await updateGalleryState(state => ({ ...state, artworks: [...state.artworks, artwork] }));
      } catch (error) {
        await removeGalleryArtworkFiles(artwork.id).catch(() => undefined);
        throw error;
      }

      return { artwork };
    },
    errorMessage: '작품을 저장하지 못했습니다.',
  });
