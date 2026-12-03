/* @vitest-environment node */

import {
  describeDeadline,
  describeGrants,
  formatExpiry,
  formatExpiryTime,
} from '@/widgets/admin-gallery/model/describe-ticket';

const NOW = Date.parse('2026-11-30T12:00:00+09:00');

describe('formatExpiry', () => {
  it('올해 만료되는 코드이면, 월과 일만 보여야 한다', () => {
    expect(formatExpiry('2026-12-07', NOW)).toBe('12월 7일');
  });

  it('올해가 아니면, 언제인지 헷갈리지 않게 연도가 붙어야 한다', () => {
    expect(formatExpiry('2027-01-31', NOW)).toBe('2027년 1월 31일');
  });
});

describe('formatExpiryTime', () => {
  it.each([
    ['00:00', '오전 12시'],
    ['09:05', '오전 9시 5분'],
    ['12:00', '오후 12시'],
    ['18:30', '오후 6시 30분'],
  ])('시간이 %s이면, %s로 보여야 한다', (time, expected) => {
    expect(formatExpiryTime(time)).toBe(expected);
  });
});

describe('describeDeadline', () => {
  it('시간을 정했으면, 그 시간까지라고 알려야 한다', () => {
    expect(describeDeadline({ expiresOn: '2099-12-07', expiresTime: '18:00' })).toBe(
      '2099년 12월 7일 오후 6시까지',
    );
  });

  it('시간을 정하지 않았으면, 그날 밤까지라고 알려야 한다', () => {
    expect(describeDeadline({ expiresOn: '2099-12-07', expiresTime: null })).toBe(
      '2099년 12월 7일 밤까지',
    );
  });
});

describe('describeGrants', () => {
  it('관 전체와 고른 작품이 섞여 있으면, 나눠서 요약해야 한다', () => {
    expect(
      describeGrants([
        { artworkIds: ['a', 'b'], hallId: 'portfolio' },
        { artworkIds: null, hallId: 'commission' },
        { artworkIds: null, hallId: 'illustration' },
      ]),
    ).toBe('Illustration, Commercial 전체, Office 2점');
  });

  it('고른 작품이 하나도 남지 않은 관이면, 요약에서 빠져야 한다', () => {
    expect(describeGrants([{ artworkIds: [], hallId: 'portfolio' }])).toBe('');
  });
});
