import { waitUntil } from 'cloudflare:workers';

import { createPdfDownloadLog as createLog } from '@/entities/pdf-file/api/create-pdf-download-log';

/**
 * 운영 코드는 기록이 끝나기를 기다리지 않고 응답합니다.
 * Worker는 응답한 뒤 남은 작업을 멈추므로, 기록이 끝날 때까지 살려 둡니다.
 */
export const createPdfDownloadLog: typeof createLog = input => {
  const saved = createLog(input);
  waitUntil(saved);

  return saved;
};
