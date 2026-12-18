// @vitest-environment node

import {
  hashGuestbookPassword,
  needsGuestbookPasswordRehash,
  verifyGuestbookPassword,
} from '@/entities/guestbook/model/password';

describe('guestbook password', () => {
  it('비밀 키 이름을 붙인 해시를 만들고, 같은 비밀번호만 통과시킨다', () => {
    const hash = hashGuestbookPassword('1234');

    expect(hash).toMatch(/^v2:test:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(verifyGuestbookPassword('1234', hash)).toBe(true);
    expect(verifyGuestbookPassword('12345', hash)).toBe(false);
    expect(needsGuestbookPasswordRehash(hash)).toBe(false);
  });

  it('같은 비밀번호도 매번 다른 해시가 된다', () => {
    expect(hashGuestbookPassword('1234')).not.toBe(hashGuestbookPassword('1234'));
  });

  it('형식이 깨진 해시는 통과시키지 않는다', () => {
    expect(verifyGuestbookPassword('1234', 'v2:test:only-three')).toBe(false);
    expect(verifyGuestbookPassword('1234', 'v9:test:aa:bb')).toBe(false);
    expect(verifyGuestbookPassword('1234', 'garbage')).toBe(false);
  });

  it('해시가 비어 있으면 빈 비밀번호만 통과한다', () => {
    expect(verifyGuestbookPassword('', null)).toBe(true);
    expect(verifyGuestbookPassword('1234', null)).toBe(false);
    expect(needsGuestbookPasswordRehash(null)).toBe(false);
  });

  it('Supabase 시절 형식과 다른 비밀 키로 만든 해시는 다시 만들어야 한다고 알린다', () => {
    expect(needsGuestbookPasswordRehash('00112233445566778899aabbccddeeff:abcd')).toBe(true);
    expect(needsGuestbookPasswordRehash('v2:old:aa:bb')).toBe(true);
  });
});
