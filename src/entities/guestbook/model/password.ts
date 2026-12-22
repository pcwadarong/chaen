import 'server-only';

/** 방문자 비밀번호 해시입니다. 관리자 비밀번호와 같은 방식이라 공용 모듈을 이름만 바꿔 씁니다. */
export {
  hashSecret as hashGuestbookPassword,
  needsSecretRehash as needsGuestbookPasswordRehash,
  verifySecret as verifyGuestbookPassword,
} from '@/shared/lib/crypto/peppered-hash';
