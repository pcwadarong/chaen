/**
 * wrangler로 D1을 다룰 때 붙일 설정 인자를 만듭니다.
 *
 * 로컬 DB의 id는 `local-chaen`으로 고정이고, 원격 DB의 id는 `CHAEN_D1_ID` 환경 변수로 받습니다.
 * 로컬 상태 파일 이름이 id에서 나와서, 설정에 원격 id를 적으면 로컬 DB가 빈 DB로 바뀝니다.
 * 그래서 원격일 때만 wrangler.d1.jsonc를 복사해 id를 바꾼 임시 설정을 씁니다.
 *
 * 직접 쓰기: CHAEN_D1_ID=<id> node scripts/wrangler-d1.mjs migrations apply chaen
 * 넘긴 인자 뒤에 원격 설정과 `--remote`를 붙여 `npx wrangler d1 ...`을 실행합니다.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL_CONFIG = join(ROOT, 'wrangler.d1.jsonc');

/**
 * wrangler.d1.jsonc를 읽습니다. 줄 전체가 주석인 줄과, prettier가 붙이는 끝 쉼표만 지웁니다.
 * 값 안에 `//`나 `,]`가 들어가면 깨지므로 그런 값은 넣지 않습니다.
 */
const readLocalConfig = () =>
  JSON.parse(
    readFileSync(LOCAL_CONFIG, 'utf8')
      .split('\n')
      .filter(line => !line.trimStart().startsWith('//'))
      .join('\n')
      .replaceAll(/,(\s*[\]}])/g, '$1'),
  );

/**
 * 원격 D1 id를 넣은 임시 설정 파일을 만들고 경로를 돌려줍니다.
 *
 * @returns {string} .wrangler/ 아래 임시 설정 파일 경로
 */
const writeRemoteConfig = () => {
  const id = process.env.CHAEN_D1_ID?.trim();
  if (!id) throw new Error('CHAEN_D1_ID가 없습니다. 원격 D1의 id를 환경 변수로 넘기세요.');

  const config = readLocalConfig();
  config.d1_databases = config.d1_databases.map(database => ({
    ...database,
    database_id: id,
    // 임시 파일이 다른 폴더에 있어 상대 경로가 어긋나지 않게 절대 경로로 바꿉니다.
    migrations_dir: join(ROOT, database.migrations_dir),
  }));

  const path = join(ROOT, '.wrangler', 'wrangler.d1.remote.json');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(config, null, 2));
  return path;
};

/**
 * `wrangler d1` 명령 뒤에 붙일 설정 인자를 돌려줍니다.
 *
 * @param {boolean} isRemote - 원격 D1이면 true
 * @returns {string[]} `-c`, 설정 경로, 그리고 `--remote` 또는 로컬 상태 폴더 인자
 */
export const d1ConfigArgs = isRemote =>
  isRemote
    ? ['-c', writeRemoteConfig(), '--remote']
    : ['-c', LOCAL_CONFIG, '--local', '--persist-to', join(ROOT, '.cloudflare/state')];

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    execFileSync('npx', ['wrangler', 'd1', ...process.argv.slice(2), ...d1ConfigArgs(true)], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
