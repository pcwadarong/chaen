import {
  getPdfFileAssetStorageConfig,
  getPdfFileStorageConfig,
} from '@/entities/pdf-file/model/config';
import type { PdfFileAssetKey, PdfFileKind } from '@/entities/pdf-file/model/types';
import { resolveFileLocation } from '@/shared/lib/storage/r2-files';

import 'server-only';

/**
 * PDF 파일 존재 여부 조회 옵션입니다.
 */
type GetPdfFileAvailabilityOptions = {
  assetKey?: PdfFileAssetKey;
  kind?: PdfFileKind;
};

/**
 * R2에 PDF 파일이 실제로 있는지 확인합니다. 내용은 읽지 않고 head로 확인합니다.
 */
const readPdfFileAvailability = async ({
  assetKey,
  kind,
}: GetPdfFileAvailabilityOptions): Promise<boolean> => {
  const storageConfig = assetKey
    ? getPdfFileAssetStorageConfig(assetKey)
    : getPdfFileStorageConfig(kind ?? 'resume');
  const { bucket, key } = resolveFileLocation(storageConfig.bucket, storageConfig.filePath);

  return (await bucket.head(key)) !== null;
};

/**
 * R2에 PDF 파일이 실제로 있는지 확인합니다.
 *
 * @param options.assetKey - 파일 하나를 고를 때
 * @param options.kind - 종류의 기본 파일을 고를 때
 * @returns 있으면 true
 */
export const getPdfFileAvailability = async ({
  assetKey,
  kind = 'resume',
}: GetPdfFileAvailabilityOptions = {}): Promise<boolean> =>
  readPdfFileAvailability({
    assetKey,
    kind,
  });
