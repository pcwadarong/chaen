/* @vitest-environment node */

import { formatKoreanDateTime } from '@/shared/lib/date/format-korean-date-time';

describe('formatKoreanDateTime', () => {
  it('UTC로 날짜가 바뀌기 전 시각이 주어졌을 때, 결과는 하루 뒤의 한국 시각이어야 한다', () => {
    expect(formatKoreanDateTime('2026-11-28T15:04:00.000Z')).toBe('2026-11-29 00:04');
  });

  it('날짜로 읽을 수 없는 값이 주어졌을 때, 결과는 받은 값 그대로여야 한다', () => {
    expect(formatKoreanDateTime('invalid-date')).toBe('invalid-date');
  });
});
