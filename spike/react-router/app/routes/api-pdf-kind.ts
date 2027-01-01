import { PDF_FILE_API_ERROR_MESSAGE } from '@/entities/pdf-file/model/pdf-file-api-error';
import { isPdfFileKind } from '@/entities/pdf-file/model/types';
import { readGrantedDocument } from '@/features/document-access/api/read-granted-document';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';

import type { Route } from './+types/api-pdf-kind';

/**
 * 종류별 PDF를 내려받게 합니다. 코드에 붙인 파일이 있으면 그 파일을, 없으면 기본 파일을 줍니다.
 * 권한이 없어도 파일이 없을 때와 같은 404를 돌려줍니다.
 */
export const loader = async ({ params }: Route.LoaderArgs) => {
  const { kind } = params;
  if (!isPdfFileKind(kind)) {
    return createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404);
  }

  return (
    (await readGrantedDocument(kind)) ??
    createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404)
  );
};
