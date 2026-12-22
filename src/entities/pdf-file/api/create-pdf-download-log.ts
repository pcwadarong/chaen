import type { CreatePdfDownloadLogInput } from '@/entities/pdf-file/model/types';
import { getDb } from '@/shared/lib/db/client';
import { pdfDownloadLogs } from '@/shared/lib/db/schema';

import 'server-only';

/**
 * PDF 다운로드 로그를 저장합니다.
 * 기록은 다운로드를 막지 않아야 해서, 저장에 실패해도 던지지 않고 false를 돌려줍니다.
 *
 * @param input - 다운로드한 파일과 요청 정보
 * @returns 저장했으면 true
 */
export const createPdfDownloadLog = async (input: CreatePdfDownloadLogInput): Promise<boolean> => {
  try {
    await getDb().insert(pdfDownloadLogs).values({
      assetKey: input.assetKey,
      countryCode: input.countryCode,
      deviceType: input.deviceType,
      fileLocale: input.fileLocale,
      id: crypto.randomUUID(),
      ip: input.ip,
      kind: input.kind,
      referer: input.referer,
      refererPath: input.refererPath,
      source: input.source,
      utmSource: input.utmSource,
    });

    return true;
  } catch (error) {
    console.error(`[pdf-file:${input.assetKey}] download log 저장 실패`, {
      error: error instanceof Error ? error.message : String(error),
    });

    return false;
  }
};
