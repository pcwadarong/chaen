import { createPdfDownloadLog } from '@/entities/pdf-file/api/create-pdf-download-log';
import { getPdfFileAssetStorageConfig } from '@/entities/pdf-file/model/config';
import {
  doesPdfDownloadSourceMatchKind,
  extractPdfDownloadRequestMetadata,
} from '@/entities/pdf-file/model/download-log';
import { PDF_FILE_API_ERROR_MESSAGE } from '@/entities/pdf-file/model/pdf-file-api-error';
import { isPdfFileAssetKey, isPdfFileDownloadSource } from '@/entities/pdf-file/model/types';
import { readGrantedDefaultDocument } from '@/features/document-access/api/read-granted-document';
import { createApiErrorResponse } from '@/shared/lib/http/api-response';

import type { Route } from './+types/api-pdf-file';

/**
 * 다운로드 기록의 IP와 나라를 Cloudflare가 직접 넣는 헤더에서만 읽게 합니다.
 * 기록 코드는 프록시와 Vercel 헤더를 먼저 보는데, Cloudflare에서는 방문자가 그 값을 마음대로 보낼 수 있습니다.
 *
 * @param request - 들어온 요청입니다.
 * @returns 방문자가 꾸밀 수 있는 헤더를 뺀 요청입니다.
 */
const withoutForwardedHeaders = (request: Request) => {
  const headers = new Headers(request.headers);
  ['x-forwarded-for', 'x-real-ip', 'x-vercel-ip-country'].forEach(name => headers.delete(name));

  return new Request(request, { headers });
};

/**
 * 권한이 있는 사람에게만 기본 PDF를 내려받게 하고, 어디서 받았는지 기록합니다.
 * 권한이 없어도 파일이 없을 때와 같은 404를 돌려줘, 문서가 있다는 사실을 알리지 않습니다.
 */
export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const { assetKey } = params;

  if (!isPdfFileAssetKey(assetKey)) {
    return createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404);
  }

  const storageConfig = getPdfFileAssetStorageConfig(assetKey);

  const fileResponse = await readGrantedDefaultDocument(assetKey);

  if (!fileResponse) {
    return createApiErrorResponse(PDF_FILE_API_ERROR_MESSAGE.notFound, 404);
  }

  const source = readPdfDownloadSource(request);

  if (source && doesPdfDownloadSourceMatchKind(source, storageConfig.kind)) {
    const metadata = extractPdfDownloadRequestMetadata({
      request: withoutForwardedHeaders(request),
    });

    void createPdfDownloadLog({
      assetKey,
      countryCode: metadata.countryCode,
      deviceType: metadata.deviceType,
      fileLocale: storageConfig.locale,
      ip: metadata.ip,
      kind: storageConfig.kind,
      referer: metadata.referer,
      refererPath: metadata.refererPath,
      source,
      utmSource: metadata.utmSource,
    })
      .then(didPersist => {
        if (!didPersist) {
          console.error('[api/pdf/file] createPdfDownloadLog skipped or failed', {
            assetKey,
            source,
          });
        }
      })
      .catch(error => {
        console.error('[api/pdf/file] createPdfDownloadLog crashed', {
          assetKey,
          error,
          source,
        });
      });
  }

  return fileResponse;
};

/**
 * 다운로드 요청의 source query를 읽고 지원하는 값만 반환합니다.
 */
const readPdfDownloadSource = (request: Request) => {
  const source = new URL(request.url).searchParams.get('source');
  if (!source || !isPdfFileDownloadSource(source)) return null;

  return source;
};
