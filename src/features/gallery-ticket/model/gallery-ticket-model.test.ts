/* @vitest-environment node */

import { createAttemptLimiter } from '@/features/gallery-ticket/model/attempt-limiter';
import { resolveTicketDestination } from '@/features/gallery-ticket/model/resolve-ticket-destination';

describe('createAttemptLimiter', () => {
  /** 지정한 횟수만큼 틀린 카운터를 만듭니다. */
  const createFailed = (count: number) => {
    const limiter = createAttemptLimiter();
    Array.from({ length: count }, () => limiter.recordFailure('ip', 0));

    return limiter;
  };

  it('같은 방문자가 10분 안에 7번 틀렸으면, 다시 시도할 수 있어야 한다', () => {
    expect(createFailed(7).isBlocked('ip', 0)).toBe(false);
  });

  it('같은 방문자가 10분 안에 8번 틀렸으면, 막되 다른 방문자는 막지 않아야 한다', () => {
    const limiter = createFailed(8);

    expect(limiter.isBlocked('ip', 0)).toBe(true);
    expect(limiter.isBlocked('other', 0)).toBe(false);
  });

  it('10분이 지나면, 다시 시도할 수 있어야 한다', () => {
    expect(createFailed(8).isBlocked('ip', 10 * 60 * 1000)).toBe(false);
  });
});

describe('resolveTicketDestination', () => {
  it('갤러리에서 뺀 사무실만 허용하면, 없는 페이지가 아니라 로비로 보내야 한다', () => {
    expect(
      resolveTicketDestination({
        documents: null,
        grants: [{ artworkIds: null, hallId: 'portfolio' }],
      }),
    ).toBe('/gallery');
  });

  it('사무실과 여는 관 하나를 허용하면, 여는 관으로 바로 보내야 한다', () => {
    const grants = [
      { artworkIds: null, hallId: 'portfolio' as const },
      { artworkIds: [], hallId: 'commission' as const },
    ];

    expect(resolveTicketDestination({ documents: null, grants })).toBe('/gallery/commercial');
  });

  it('코드가 관 하나만 허용하면, 그 관으로 보내야 한다', () => {
    expect(
      resolveTicketDestination({
        documents: null,
        grants: [{ artworkIds: null, hallId: 'commission' }],
      }),
    ).toBe('/gallery/commercial');
  });

  it('코드가 여러 관을 허용하면, 로비로 보내야 한다', () => {
    expect(
      resolveTicketDestination({
        documents: null,
        grants: [
          { artworkIds: null, hallId: 'commission' },
          { artworkIds: null, hallId: 'illustration' },
        ],
      }),
    ).toBe('/gallery');
  });

  it('문서만 받는 코드면, 볼 작품이 없는 갤러리 대신 이력서로 보내야 한다', () => {
    const documents = { portfolio: null, resume: null };

    expect(resolveTicketDestination({ documents, grants: [] })).toBe('/resume');
    expect(
      resolveTicketDestination({ documents, grants: [{ artworkIds: null, hallId: 'commission' }] }),
    ).toBe('/gallery/commercial');
  });
});
