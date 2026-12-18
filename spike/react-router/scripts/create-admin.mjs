/**
 * 관리자 계정을 D1에 한 번 만듭니다. 회원가입 주소는 막혀 있어 이 스크립트로만 만들 수 있습니다.
 * 비밀번호는 터미널에서 직접 입력하고, 화면과 파일 어디에도 남기지 않습니다.
 * 만든 뒤 /admin/login에서 로그인하면 OTP 앱 등록 화면이 이어집니다.
 *
 * 사용: node scripts/create-admin.mjs --email=<이메일> [--remote]
 *
 * PASSWORD_PEPPER는 환경 변수에서 읽고, 없으면 입력받습니다. Worker 비밀값과 같은 값이어야 로그인됩니다.
 * 해시 방식은 src/shared/lib/crypto/peppered-hash.ts와 같아야 하며, 테스트가 둘을 맞춰 봅니다.
 */
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * peppered-hash.ts의 `hashSecret`과 같은 형식으로 해시를 만듭니다.
 *
 * @param {string} password - 관리자 비밀번호
 * @param {{ id: string; value: string }} pepper - 비밀 키와 그 이름
 * @returns {string} `v2:{비밀 키 이름}:{saltHex}:{derivedKeyHex}`
 */
export const hashAdminPassword = (password, pepper) => {
  const salt = randomBytes(16).toString('hex');
  const key = scryptSync(createHmac('sha256', pepper.value).update(password).digest(), salt, 64, {
    N: 2 ** 12,
    p: 1,
    r: 8,
  });

  return `v2:${pepper.id}:${salt}:${key.toString('hex')}`;
};

const sqlString = value => `'${String(value).replaceAll("'", "''")}'`;

/**
 * 관리자 사용자와 비밀번호 계정을 넣는 SQL을 만듭니다. Better Auth의 이메일 로그인 계정과 같은 모양입니다.
 *
 * @param {{ email: string; passwordHash: string; now?: number; userId?: string }} input
 * @returns {string} INSERT 두 줄
 */
export const buildCreateAdminSql = ({
  email,
  now = Date.now(),
  passwordHash,
  userId = randomUUID(),
}) =>
  [
    `INSERT INTO auth_users (id, name, email, email_verified, two_factor_enabled, created_at, updated_at) VALUES (${sqlString(userId)}, 'admin', ${sqlString(email.toLowerCase())}, 1, 0, ${now}, ${now});`,
    `INSERT INTO auth_accounts (id, user_id, account_id, provider_id, password, created_at, updated_at) VALUES (${sqlString(randomUUID())}, ${sqlString(userId)}, ${sqlString(userId)}, 'credential', ${sqlString(passwordHash)}, ${now}, ${now});`,
  ].join('\n');

/** 입력한 글자를 화면에 보이지 않게 한 줄 읽습니다. */
const readHidden = prompt =>
  new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
      reject(new Error('비밀번호는 터미널에서 직접 입력해야 합니다.'));
      return;
    }
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = char => {
      if (char === '\u0003') process.exit(130);
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
        return;
      }
      value = char === '\u007f' ? value.slice(0, -1) : value + char;
    };
    stdin.on('data', onData);
  });

const main = async () => {
  const email = process.argv.find(arg => arg.startsWith('--email='))?.slice('--email='.length);
  const isRemote = process.argv.includes('--remote');
  if (!email?.includes('@')) {
    console.error('사용: node scripts/create-admin.mjs --email=<이메일> [--remote]');
    process.exit(1);
  }

  const password = await readHidden('관리자 비밀번호: ');
  if (password.length < 12) throw new Error('비밀번호는 12자 이상이어야 합니다.');
  if (password !== (await readHidden('한 번 더: '))) throw new Error('비밀번호가 서로 다릅니다.');

  const pepper = {
    id: process.env.PASSWORD_PEPPER_ID || 'p1',
    value: process.env.PASSWORD_PEPPER || (await readHidden('PASSWORD_PEPPER: ')),
  };
  if (!pepper.value) throw new Error('PASSWORD_PEPPER가 없습니다.');

  // SQL에 비밀번호 해시가 들어 있어, 나만 읽을 수 있는 임시 폴더에 두고 실행 후 바로 지웁니다.
  const dir = mkdtempSync(join(tmpdir(), 'chaen-admin-'));
  const file = join(dir, 'create-admin.sql');
  try {
    writeFileSync(
      file,
      buildCreateAdminSql({ email, passwordHash: hashAdminPassword(password, pepper) }),
      {
        mode: 0o600,
      },
    );
    execFileSync(
      'npx',
      [
        'wrangler',
        'd1',
        'execute',
        'chaen',
        '--file',
        file,
        '-c',
        'wrangler.d1.jsonc',
        ...(isRemote ? ['--remote'] : ['--local', '--persist-to', '.cloudflare/state']),
      ],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    );
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }

  console.log(
    `${email} 관리자 계정을 만들었습니다. /admin/login에서 로그인해 OTP 앱을 등록하세요.`,
  );
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
