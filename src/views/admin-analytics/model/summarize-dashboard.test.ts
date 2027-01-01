/* @vitest-environment node */

import {
  countRecentDownloads,
  getNiceMax,
  pickExpiringTickets,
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
  it('비공개 글과 예약 글이 섞여 있을 때, 결과는 지금 볼 수 있는 글만 세고 조회수는 모두 더해야 한다', () => {
    const publish_at = '2026-11-30T00:00:00.000Z';

    expect(
      summarizeArticles(
        [
          { publish_at, view_count: 10, visibility: 'public' },
          { publish_at, view_count: 5, visibility: 'private' },
          { publish_at: '2026-12-02T00:00:00.000Z', view_count: 1, visibility: 'public' },
          { publish_at, view_count: null, visibility: 'public' },
        ],
        now,
      ),
    ).toEqual({ publicCount: 2, viewCount: 16 });
  });
});

describe('pickExpiringTickets', () => {
  const ticket = (id: string, expiresOn: string | null, enabled = true) => ({
    code: 'ABCDE-FGHJK',
    documents: null,
    enabled,
    expiresOn,
    expiresTime: null,
    grants: [],
    id,
    label: `코드 ${id}`,
    passSecret: 'secret',
  });

  it('여러 상태의 코드가 섞여 있을 때, 결과는 켜져 있고 사흘 안에 끝나는 코드만 담아야 한다', () => {
    const tickets = [
      ticket('soon', '2026-12-03'),
      ticket('later', '2027-01-31'),
      ticket('past', '2026-11-20'),
      ticket('off', '2026-12-03', false),
      ticket('forever', null),
    ];

    expect(pickExpiringTickets(tickets, now).map(({ id }) => id)).toEqual(['soon']);
  });

  it('코드를 고르면, 결과에는 코드 값과 서명 키가 없어야 한다', () => {
    expect(pickExpiringTickets([ticket('soon', '2026-12-03')], now)).toEqual([
      { expiresOn: '2026-12-03', expiresTime: null, id: 'soon', label: '코드 soon' },
    ]);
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
