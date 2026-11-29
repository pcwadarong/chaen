/* @vitest-environment node */

import {
  getDaysLeft,
  getKoreanDate,
  getTicketStatus,
  sortTickets,
} from '@/features/manage-gallery/model/ticket-status';

/** 한국 시각으로 11월 30일 0시 30분이며, UTC로는 아직 11월 29일입니다. */
const NOW = Date.parse('2026-11-30T00:30:00+09:00');

describe('ticket-status', () => {
  it('한국이 자정을 넘겼으면, UTC가 전날이어도 한국 날짜를 써야 한다', () => {
    expect(getKoreanDate(0, NOW)).toBe('2026-11-30');
  });

  it.each([
    ['2026-11-30', 0],
    ['2026-12-03', 3],
    ['2026-11-29', -1],
    [null, null],
  ])('만료일이 %s이면, 남은 날은 %s이어야 한다', (expiresOn, expected) => {
    expect(getDaysLeft(expiresOn, NOW)).toBe(expected);
  });

  it.each([
    ['만료일 당일이면', true, '2026-11-30', 'expiring'],
    ['만료가 3일 남았으면', true, '2026-12-03', 'expiring'],
    ['만료가 4일 남았으면', true, '2026-12-04', 'active'],
    ['만료일이 지났으면', true, '2026-11-29', 'expired'],
    ['무기한이면', true, null, 'active'],
    ['만료됐지만 꺼두었으면', false, '2026-11-01', 'off'],
  ] as const)('%s, 상태는 정해진 값이어야 한다', (_label, enabled, expiresOn, expected) => {
    expect(getTicketStatus({ enabled, expiresOn }, NOW)).toBe(expected);
  });

  it('만료일 당일이라도 정한 시간이 지났으면, 상태는 만료여야 한다', () => {
    expect(
      getTicketStatus({ enabled: true, expiresOn: '2026-11-30', expiresTime: '00:30' }, NOW),
    ).toBe('expired');
  });

  it('같은 날 만료되면, 시간이 이른 코드가 먼저 보여야 한다', () => {
    const tickets = [
      { enabled: true, expiresOn: '2026-12-01', expiresTime: null, id: '밤' },
      { enabled: true, expiresOn: '2026-12-01', expiresTime: '09:00', id: '아침' },
    ];

    expect(sortTickets(tickets, NOW).map(({ id }) => id)).toEqual(['아침', '밤']);
  });

  it('여러 상태가 섞여 있으면, 쓸 수 있는 코드를 만료가 가까운 순서로 먼저 보여야 한다', () => {
    const tickets = [
      { enabled: true, expiresOn: '2026-11-01', id: '만료' },
      { enabled: true, expiresOn: null, id: '무기한' },
      { enabled: false, expiresOn: '2026-12-01', id: '꺼짐' },
      { enabled: true, expiresOn: '2026-12-02', id: '곧' },
    ];

    expect(sortTickets(tickets, NOW).map(({ id }) => id)).toEqual(['곧', '무기한', '만료', '꺼짐']);
  });
});
