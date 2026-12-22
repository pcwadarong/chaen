import { readPdfFileResponse } from '@/entities/pdf-file/api/read-pdf-file';
import { PDF_FILE_API_ERROR_MESSAGE } from '@/entities/pdf-file/model/pdf-file-api-error';
import { isPdfFileKind } from '@/entities/pdf-file/model/types';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';

type PdfFileRouteContext = {
  params: Promise<{
    kind: string;
  }>;
};

/**
 * 종류별 기본 PDF를 내려받게 합니다.
 */
export const GET = async (_request: Request, { params }: PdfFileRouteContext) => {
  const { kind } = await params;
  if (!isPdfFileKind(kind)) {
    return createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404);
  }

  const response = await readPdfFileResponse({ kind });

  return response ?? createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404);
};
