import { formatYearMonthDay } from '@/shared/lib/date/format-year-month-day';

describe('formatYearMonthDay', () => {
  it('날짜를 YYYY-MM-DD 형식으로 변환한다', () => {
    expect(formatYearMonthDay('2026-02-24T09:00:00+00:00')).toBe('2026-02-24');
  });

  it('한국에서 이미 다음 날인 UTC 시각이 주어졌을 때, 결과는 한국 날짜여야 한다', () => {
    expect(formatYearMonthDay('2026-04-12T14:59:59.999Z')).toBe('2026-04-12');
    expect(formatYearMonthDay('2026-04-12T15:00:00.000Z')).toBe('2026-04-13');
  });

  it('잘못된 값이면 null을 반환한다', () => {
    expect(formatYearMonthDay('invalid-date')).toBeNull();
    expect(formatYearMonthDay(null)).toBeNull();
  });
});
