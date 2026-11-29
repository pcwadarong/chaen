/* @vitest-environment node */

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { canViewArtwork, getOpenHallIds } from '@/entities/gallery/lib/gallery-access';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

const createTicket = (grants: GalleryTicket['grants']): GalleryTicket => ({
  code: 'ABCDE-FGHJK',
  enabled: true,
  expiresOn: null,
  expiresTime: null,
  grants,
  id: '11111111-1111-4111-8111-111111111111',
  label: '테스트',
  passSecret: 'secret',
});

const createVisitor = (grants: GalleryTicket['grants'] = [], isAdmin = false) => ({
  heldTickets: grants.length > 0 ? [createTicket(grants)] : [],
  isAdmin,
  state: createEmptyGalleryState(),
});

describe('getOpenHallIds', () => {
  it('코드가 없으면, 어떤 관도 열리지 않아야 한다', () => {
    expect(getOpenHallIds(createVisitor())).toEqual([]);
  });

  it('코드가 일러스트관만 허용하면, 일러스트관만 열려야 한다', () => {
    expect(getOpenHallIds(createVisitor([{ artworkIds: null, hallId: 'illustration' }]))).toEqual([
      'illustration',
    ]);
  });

  it('관이 꺼져 있으면, 그 관의 코드가 있어도 열리지 않아야 한다', () => {
    const visitor = createVisitor([{ artworkIds: null, hallId: 'illustration' }]);
    visitor.state.halls.illustration.enabled = false;
    expect(getOpenHallIds(visitor)).toEqual([]);
  });

  it('설정을 읽지 못했으면, 관리자에게도 관이 열리지 않아야 한다', () => {
    expect(getOpenHallIds({ ...createVisitor([], true), state: null })).toEqual([]);
  });
});

describe('canViewArtwork', () => {
  const artwork = { hallId: 'commission', id: 'a' } as const;

  it('코드가 관 전체를 허용하면, 그 관의 작품을 볼 수 있어야 한다', () => {
    const visitor = createVisitor([{ artworkIds: null, hallId: 'commission' }]);
    expect(canViewArtwork(visitor, artwork)).toBe(true);
  });

  it('코드가 다른 작품만 허용하면, 같은 관이라도 볼 수 없어야 한다', () => {
    const visitor = createVisitor([{ artworkIds: ['b'], hallId: 'commission' }]);
    expect(canViewArtwork(visitor, artwork)).toBe(false);
  });

  it('허용한 작품이 모두 삭제되어 목록이 비면, 관 전체가 열리지 않아야 한다', () => {
    const visitor = createVisitor([{ artworkIds: [], hallId: 'commission' }]);
    expect(canViewArtwork(visitor, artwork)).toBe(false);
  });

  it('다른 관의 작품 id를 코드에 적어도, 관이 다르면 볼 수 없어야 한다', () => {
    const visitor = createVisitor([{ artworkIds: ['a'], hallId: 'illustration' }]);
    expect(canViewArtwork(visitor, artwork)).toBe(false);
  });
});
