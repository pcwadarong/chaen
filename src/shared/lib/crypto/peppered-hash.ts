// 방문자 비밀번호(방명록, 댓글)와 관리자 비밀번호가 함께 쓰는 해시입니다.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

import { env } from 'cloudflare:workers';

import 'server-only';

const SCRYPT_LENGTH = 64;
const SALT_LENGTH = 16;

/**
 * 지금 쓰는 해시입니다. 비밀 키(pepper)로 HMAC을 먼저 거쳐서, DB만 새면 대입해 볼 방법이 없습니다.
 * 그래서 scrypt 강도를 Workers 무료 플랜 CPU 한도(10ms) 안에 들도록 2^12로 둡니다(로컬 측정 4~6ms).
 */
const CURRENT_SCRYPT_OPTIONS = { N: 2 ** 12, r: 8, p: 1 } as const;

/** Supabase 시절 해시입니다. 비밀 키 없이 2^14로 만들었고, 확인에 성공하면 지금 방식으로 바꿉니다. */
const LEGACY_SCRYPT_OPTIONS = { N: 2 ** 14, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

/** 해시 문자열 맨 앞의 표시입니다. 뒤에 어떤 비밀 키로 만들었는지(`PASSWORD_PEPPER_ID`)가 붙습니다. */
const CURRENT_PREFIX = 'v2';

/**
 * Worker 비밀값에서 비밀 키와 그 이름을 읽습니다.
 * 키가 없으면 해시를 만들 수도 확인할 수도 없으므로, 조용히 넘어가지 않고 멈춥니다.
 */
const readPepper = (): { id: string; value: string } => {
  const value = env.PASSWORD_PEPPER;
  if (!value) throw new Error('[peppered-hash] PASSWORD_PEPPER 비밀값이 없습니다.');

  return { id: env.PASSWORD_PEPPER_ID || 'p1', value };
};

const deriveCurrentKey = (plainText: string, salt: string, pepper: string) =>
  scryptSync(
    createHmac('sha256', pepper).update(plainText).digest(),
    salt,
    SCRYPT_LENGTH,
    CURRENT_SCRYPT_OPTIONS,
  );

const matchesKey = (suppliedKey: Buffer, storedKeyHex: string) => {
  const storedKey = Buffer.from(storedKeyHex, 'hex');
  if (suppliedKey.byteLength !== storedKey.byteLength) return false;

  return timingSafeEqual(suppliedKey, storedKey);
};

/**
 * 평문 비밀번호를 검증 가능한 해시 문자열로 변환합니다.
 *
 * @param plainText - 입력한 비밀번호
 * @returns `v2:{비밀 키 이름}:{saltHex}:{derivedKeyHex}`
 */
export const hashSecret = (plainText: string): string => {
  const pepper = readPepper();
  const salt = randomBytes(SALT_LENGTH).toString('hex');
  const derivedKey = deriveCurrentKey(plainText, salt, pepper.value).toString('hex');

  return `${CURRENT_PREFIX}:${pepper.id}:${salt}:${derivedKey}`;
};

/**
 * 저장된 해시와 입력 비밀번호가 일치하는지 확인합니다.
 * 지금 방식과 Supabase 시절 방식(`{saltHex}:{derivedKeyHex}`)을 모두 읽습니다.
 *
 * @param plainText - 입력한 비밀번호
 * @param storedHash - DB에 저장된 해시. 비어 있으면 빈 비밀번호만 통과합니다
 * @returns 일치하면 true
 */
export const verifySecret = (plainText: string, storedHash: string | null): boolean => {
  if (!storedHash) return plainText.length === 0;

  const parts = storedHash.split(':');

  if (parts.length === 2) {
    const [salt, storedKeyHex] = parts;
    if (!salt || !storedKeyHex) return false;

    return matchesKey(
      scryptSync(plainText, salt, SCRYPT_LENGTH, LEGACY_SCRYPT_OPTIONS),
      storedKeyHex,
    );
  }

  const [prefix, pepperId, salt, storedKeyHex] = parts;
  if (parts.length !== 4 || prefix !== CURRENT_PREFIX || !salt || !storedKeyHex) return false;

  const pepper = readPepper();
  // 다른 키로 만든 해시는 지금 키로 확인할 수 없습니다. 키를 바꿀 때는 옛 키도 읽도록 여기를 넓힙니다.
  if (pepperId !== pepper.id) return false;

  return matchesKey(deriveCurrentKey(plainText, salt, pepper.value), storedKeyHex);
};

/**
 * 확인에 성공한 해시를 지금 방식으로 다시 만들어야 하는지 알려 줍니다.
 *
 * @param storedHash - DB에 저장된 해시
 * @returns Supabase 시절 형식이거나 지금 쓰지 않는 비밀 키로 만든 해시면 true
 */
export const needsSecretRehash = (storedHash: string | null): boolean => {
  if (!storedHash) return false;

  const [prefix, pepperId] = storedHash.split(':');
  if (prefix !== CURRENT_PREFIX) return true;

  return pepperId !== readPepper().id;
};
