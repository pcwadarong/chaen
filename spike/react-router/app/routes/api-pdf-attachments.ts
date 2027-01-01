import { storePdfAttachment } from '@/entities/pdf-file/api/pdf-attachment';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { runJsonRoute } from '@/shared/lib/http/run-json-route';

import { readPdfUpload } from '../read-pdf-upload.server';
import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-pdf-attachments';

/** Worker 메모리(128MB) 안에서 form-data와 파일을 함께 들고 있을 수 있는 크기입니다. */
const MAX_FILE_BYTES = 30 * 1024 * 1024;

/**
 * 관리자가 코드에 붙일 PDF를 비공개 버킷에 저장하고, 코드에 적을 id를 돌려줍니다.
 */
export const action = async ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () =>
    runJsonRoute({
      adminOnly: true,
      action: async () => {
        const file = await readPdfUpload(request);
        if (!file) return createApiErrorResponse('PDF 파일만 첨부할 수 있어요', 400);
        if (file.size > MAX_FILE_BYTES) {
          return createApiErrorResponse('30MB보다 작은 PDF를 골라주세요', 400);
        }

        return { id: await storePdfAttachment(file) };
      },
      errorMessage: '파일을 올리지 못했어요',
    }),
  );
