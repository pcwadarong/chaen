import {
  buildPdfFileAssetDownloadPath,
  revalidatePdfDependentPaths,
  uploadPdfFile,
} from '@/entities/pdf-file';
import { getPdfFileAssetStorageConfig } from '@/entities/pdf-file/model/config';
import { PDF_FILE_API_ERROR_MESSAGE } from '@/entities/pdf-file/model/pdf-file-api-error';
import { isPdfFileAssetKey } from '@/entities/pdf-file/model/types';
import { API_INTERNAL_ERROR_MESSAGE } from '@/shared/lib/http/api-error-catalog';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';
import { runJsonRoute } from '@/shared/lib/http/run-json-route';

import { readPdfUpload } from '../read-pdf-upload.server';
import { runWriteRoute } from '../write-route.server';

import type { Route } from './+types/api-pdf-file-upload';

/**
 * 관리자 대시보드에서 개별 PDF 자산 고정 경로를 교체 업로드합니다.
 */
export const action = async ({ params, request }: Route.ActionArgs) =>
  runWriteRoute(request, () =>
    runJsonRoute({
      adminOnly: true,
      action: async () => {
        const { assetKey } = params;

        if (!isPdfFileAssetKey(assetKey)) {
          return createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404);
        }

        const file = await readPdfUpload(request);

        if (!file) {
          return createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.invalidUploadPayload, 400);
        }

        const storageConfig = getPdfFileAssetStorageConfig(assetKey);
        const filePath = await uploadPdfFile({
          bucket: storageConfig.bucket,
          file,
          filePath: storageConfig.filePath,
        });

        revalidatePdfDependentPaths(storageConfig.kind);

        return {
          assetKey,
          downloadFileName: storageConfig.downloadFileName,
          downloadPath: buildPdfFileAssetDownloadPath(assetKey),
          filePath,
          isPdfReady: true,
        };
      },
      errorMessage: API_INTERNAL_ERROR_MESSAGE.pdfUploadFailed,
    }),
  );
