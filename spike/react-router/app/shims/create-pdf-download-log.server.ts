import { waitUntil } from 'cloudflare:workers';

import { createPdfDownloadLog as createLog } from '@/entities/pdf-file/api/create-pdf-download-log';

import { isLocalDatabase } from '../is-local-database.server';

/**
 * 운영 코드는 기록이 끝나기를 기다리지 않고 응답합니다.
 * Worker는 응답한 뒤 남은 작업을 멈추므로, 기록이 끝날 때까지 살려 둡니다.
 * 운영 DB 주소로 실행하면 시험한 내려받기가 실제 통계에 섞이므로 기록하지 않습니다.
 */
export const createPdfDownloadLog: typeof createLog = input => {
  if (!isLocalDatabase) return Promise.resolve(false);
  const saved = createLog(input);
  waitUntil(saved);

  return saved;
};
