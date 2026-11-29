/* @vitest-environment node */

import { isTicketExpired } from '@/entities/gallery/lib/ticket-expiry';
import { galleryTicketSettingsSchema } from '@/entities/gallery/model/schema';

const at = (time: string) => Date.parse(`2026-12-31T${time}+09:00`);

describe('isTicketExpired', () => {
  it.each([
    ['정한 시간 1초 전이면', '18:00', '17:59:59', false],
    ['정한 시간이 되면', '18:00', '18:00:00', true],
    ['시간을 정하지 않고 만료일 밤이면', null, '23:59:59', false],
    ['자정(00:00)으로 정했으면, 그날이 시작될 때', '00:00', '00:00:00', true],
  ])('%s, 만료 여부는 정해진 값이어야 한다', (_label, expiresTime, now, expected) => {
    expect(isTicketExpired({ expiresOn: '2026-12-31', expiresTime }, at(now))).toBe(expected);
  });

  it('무기한이면, 시간이 남아 있어도 만료되지 않아야 한다', () => {
    expect(isTicketExpired({ expiresOn: null, expiresTime: '00:00' })).toBe(false);
  });

  it('읽을 수 없는 날짜이면, 열어 두지 않고 만료로 봐야 한다', () => {
    expect(isTicketExpired({ expiresOn: 'broken' })).toBe(true);
  });
});

describe('galleryTicketSettingsSchema', () => {
  const settings = {
    enabled: true,
    expiresOn: '2026-12-31',
    grants: [{ artworkIds: null, hallId: 'illustration' }],
    label: '테스트',
  };

  it('시간이 생기기 전에 만든 코드이면, 시간을 정하지 않은 것으로 읽어야 한다', () => {
    expect(galleryTicketSettingsSchema.parse(settings).expiresTime).toBeNull();
  });

  it.each(['24:00', '9:00', '18:60', '저녁'])(
    '시간이 %s이면, 저장을 거부해야 한다',
    expiresTime => {
      expect(galleryTicketSettingsSchema.safeParse({ ...settings, expiresTime }).success).toBe(
        false,
      );
    },
  );
});
