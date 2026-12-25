/* @vitest-environment node */

import { formatYear } from '@/shared/lib/date/format-year';

describe('formatYear', () => {
  it('한국에서 이미 새해인 UTC 시각이 주어졌을 때, 결과는 새해 연도여야 한다', () => {
    expect(formatYear('2025-12-31T14:59:59.999Z', 'en')).toBe('2025');
    expect(formatYear('2025-12-31T15:00:00.000Z', 'en')).toBe('2026');
  });

  it('잘못된 값이면 null을 반환한다', () => {
    expect(formatYear('invalid-date', 'ko')).toBeNull();
    expect(formatYear(null, 'ko')).toBeNull();
  });
});
