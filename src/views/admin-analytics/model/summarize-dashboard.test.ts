/* @vitest-environment node */

import {
  countRecentDownloads,
  getNiceMax,
  summarizeArticles,
} from '@/views/admin-analytics/model/summarize-dashboard';

const now = Date.parse('2026-12-01T00:00:00.000Z');

describe('countRecentDownloads', () => {
  it('28일보다 오래된 기록이 섞여 있을 때, 결과는 기간 안의 기록만 세어야 한다', () => {
    const logs = [
      { created_at: '2026-11-30T00:00:00.000Z' },
      { created_at: '2026-11-03T00:00:00.000Z' },
      { created_at: '2026-11-02T23:59:59.000Z' },
    ];

    expect(countRecentDownloads(logs, { limit: 100, now })).toBe('2');
  });

  it('읽어온 기록이 모두 기간 안일 때, 결과는 더 있을 수 있음을 나타내야 한다', () => {
    const logs = [{ created_at: '2026-11-30T00:00:00.000Z' }];

    expect(countRecentDownloads(logs, { limit: 1, now })).toBe('1+');
  });
});

describe('summarizeArticles', () => {
  it('비공개 글과 조회수가 없는 글이 섞여 있을 때, 결과는 공개된 글만 세고 조회수는 모두 더해야 한다', () => {
    expect(
      summarizeArticles([
        { view_count: 10, visibility: 'public' },
        { view_count: 5, visibility: 'private' },
        { view_count: null, visibility: null },
      ]),
    ).toEqual({ publicCount: 2, viewCount: 15 });
  });
});

describe('getNiceMax', () => {
  it.each([
    [[0, 0], 1],
    [[3, 7], 8],
    [[13], 20],
    [[214], 300],
    [[1000], 1000],
  ])('값이 %j일 때, 눈금의 끝은 %i이어야 한다', (values, expected) => {
    expect(getNiceMax(values)).toBe(expected);
  });
});
