import { EDITOR_API_ERROR_MESSAGE } from '@/entities/editor/model/editor-api-error';
import { isAllowedEditorAttachmentFile } from '@/entities/editor/model/editor-attachment-policy';
import type { EditorContentType } from '@/entities/editor/model/editor-types';
import { uploadEditorAttachmentFile } from '@/entities/editor/server';
import { API_INTERNAL_ERROR_MESSAGE } from '@/shared/lib/http/api-error-catalog';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { runJsonRoute } from '@/shared/lib/http/run-json-route';

import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-attachments';

const contentTypes: EditorContentType[] = ['article', 'project', 'resume'];

/**
 * 관리자 편집 화면의 첨부 파일 업로드 요청을 처리합니다.
 */
export const action = async ({ request }: Route.ActionArgs) =>
  runWriteRoute(request, () =>
    runJsonRoute({
      adminOnly: true,
      action: async () => {
        const formData = await request.formData();
        const file = formData.get('file');
        const contentType = formData.get('contentType');

        if (!(file instanceof File))
          return createApiErrorResponse(EDITOR_API_ERROR_MESSAGE.attachmentUploadMissingFile, 400);

        if (
          typeof contentType !== 'string' ||
          !contentTypes.includes(contentType as EditorContentType) ||
          !isAllowedEditorAttachmentFile(file)
        ) {
          return createApiErrorResponse(
            EDITOR_API_ERROR_MESSAGE.attachmentUploadInvalidPayload,
            400,
          );
        }

        return uploadEditorAttachmentFile({
          contentType: contentType as EditorContentType,
          file,
        });
      },
      errorMessage: API_INTERNAL_ERROR_MESSAGE.attachmentUploadFailed,
    }),
  );
