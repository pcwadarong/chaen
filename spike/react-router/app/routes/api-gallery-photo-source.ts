import { downloadPhotoFile, hasPhotoFile } from '@/entities/hero-photo/api/manage-photo-files';
import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';

import type { Route } from './+types/api-gallery-photo-source';

/** 메인 사진 이름 모양입니다. 하위 폴더나 `..`로 다른 파일을 읽지 못하게 합니다. */
const PHOTO_FILE_NAME = /^[\w.-]+$/;

/**
 * 관리자가 사진을 코드로만 보게 옮길 때, 브라우저가 줄이려고 원본 사진을 같은 주소에서 받습니다.
 * `files.chaen.work`에서 바로 받으면 다른 출처라 캔버스가 읽지 못합니다.
 */
export const loader = async ({ request }: Route.LoaderArgs) => {
  try {
    await requireAdmin({ onUnauthorized: 'throw' });
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return createApiErrorResponse('Forbidden', 403);
    throw error;
  }

  const path = new URL(request.url).searchParams.get('path') ?? '';
  if (!PHOTO_FILE_NAME.test(path) || path.startsWith('.') || !(await hasPhotoFile(path))) {
    return createApiErrorResponse('사진을 찾지 못했어요', 404);
  }

  const file = await downloadPhotoFile(path);

  return new Response(file, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': file.type,
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
