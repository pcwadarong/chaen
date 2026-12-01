// @ts-check
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = resolve(__dirname, '../.next/server/middleware-manifest.json');

/**
 * 빌드 결과에 미들웨어가 들어갔는지 확인한다.
 * Next.js는 미들웨어를 찾지 못해도 오류 없이 빌드를 끝낸다.
 */
const run = () => {
  const { middleware } = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));

  if (middleware?.['/']) {
    console.log('[check-middleware-build] 미들웨어가 빌드에 포함되어 있습니다.');
    return;
  }

  console.error(
    '[check-middleware-build] 빌드에 미들웨어가 없습니다. 파일이 src/middleware.ts에 있는지 확인하세요.',
  );
  process.exit(1);
};

run();
