import {
  getPdfFileAssetStorageConfig,
  getPdfFileStorageConfig,
} from '@/entities/pdf-file/model/config';
import type { PdfFileAssetKey, PdfFileKind } from '@/entities/pdf-file/model/types';
import { createFileResponse, resolveFileLocation } from '@/shared/lib/storage/r2-files';

import 'server-only';

type ReadPdfFileOptions = {
  assetKey?: PdfFileAssetKey;
  kind?: PdfFileKind;
};

/**
 * PDF를 R2에서 읽어 저장 창이 뜨는 응답으로 돌려줍니다.
 * Supabase 때는 서명 주소로 넘겼지만, 이력서는 이제 공개 주소가 없는 버킷에 있어 Worker가 직접 보냅니다.
 *
 * @param options.assetKey - 파일 하나를 고를 때 (예: `resume-ko`)
 * @param options.kind - 종류의 기본 파일을 고를 때. assetKey가 있으면 무시합니다
 * @returns 파일이 없으면 null
 */
export const readPdfFileResponse = async ({
  assetKey,
  kind = 'resume',
}: ReadPdfFileOptions = {}): Promise<Response | null> => {
  const storageConfig = assetKey
    ? getPdfFileAssetStorageConfig(assetKey)
    : getPdfFileStorageConfig(kind);
  const { bucket, key } = resolveFileLocation(storageConfig.bucket, storageConfig.filePath);
  const object = await bucket.get(key);
  if (!object) return null;

  return createFileResponse(object, { downloadFileName: storageConfig.downloadFileName });
};
