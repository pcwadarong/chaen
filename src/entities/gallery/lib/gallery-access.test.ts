/* @vitest-environment node */

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import {
  canViewArtwork,
  canViewPhoto,
  getLobbyHallAccess,
  getOpenHallIds,
} from '@/entities/gallery/lib/gallery-access';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

const createTicket = (grants: GalleryTicket['grants']): GalleryTicket => ({
  code: 'ABCDE-FGHJK',
  documents: null,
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

  it('갤러리에서 뺀 사무실 관은, 그 관의 코드가 있어도 관리자에게도 열리지 않아야 한다', () => {
    const grants = [{ artworkIds: null, hallId: 'portfolio' as const }];

    expect(getOpenHallIds(createVisitor(grants))).toEqual([]);
    expect(getOpenHallIds(createVisitor(grants, true))).not.toContain('portfolio');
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

describe('사진관', () => {
  const createPhotoVisitor = (
    photo: { enabled: boolean; isPublic: boolean },
    grants: GalleryTicket['grants'] = [],
  ) => {
    const visitor = createVisitor(grants);
    visitor.state.halls.photo = photo;

    return visitor;
  };
  const locked = { hallId: 'photo', id: 'locked' } as const;

  it('상시 개방이면, 코드가 없어도 들어가서 누구나 보는 사진만 볼 수 있어야 한다', () => {
    const visitor = createPhotoVisitor({ enabled: true, isPublic: true });

    expect(getOpenHallIds(visitor)).toEqual(['photo']);
    expect(canViewPhoto(visitor, 'a.jpg')).toBe(true);
    expect(canViewArtwork(visitor, locked)).toBe(false);
  });

  it('상시 개방이어도, 코드가 허용한 잠근 사진은 함께 볼 수 있어야 한다', () => {
    const visitor = createPhotoVisitor({ enabled: true, isPublic: true }, [
      { artworkIds: ['locked'], hallId: 'photo' },
    ]);

    expect(canViewPhoto(visitor, 'a.jpg')).toBe(true);
    expect(canViewArtwork(visitor, locked)).toBe(true);
    expect(canViewArtwork(visitor, { hallId: 'photo', id: 'other' })).toBe(false);
  });

  it('상시 개방을 끄면, 코드가 허용한 사진만 볼 수 있어야 한다', () => {
    const hall = { enabled: true, isPublic: false };
    const visitor = createPhotoVisitor(hall, [{ artworkIds: ['a.jpg'], hallId: 'photo' }]);

    expect(getOpenHallIds(createPhotoVisitor(hall))).toEqual([]);
    expect(canViewPhoto(visitor, 'a.jpg')).toBe(true);
    expect(canViewPhoto(visitor, 'b.jpg')).toBe(false);
  });

  it('다른 관의 코드만 있으면, 상시 개방을 끈 사진관에는 들어갈 수 없어야 한다', () => {
    const visitor = createPhotoVisitor({ enabled: true, isPublic: false }, [
      { artworkIds: null, hallId: 'commission' },
    ]);

    expect(getOpenHallIds(visitor)).toEqual(['commission']);
    expect(canViewPhoto(visitor, 'a.jpg')).toBe(false);
  });

  it('사진관을 닫으면, 상시 개방이어도 코드가 있어도 볼 수 없어야 한다', () => {
    const visitor = createPhotoVisitor({ enabled: false, isPublic: true }, [
      { artworkIds: null, hallId: 'photo' },
    ]);

    expect(getOpenHallIds(visitor)).toEqual([]);
    expect(canViewPhoto(visitor, 'a.jpg')).toBe(false);
    expect(canViewArtwork(visitor, locked)).toBe(false);
  });

  it('처음에는, 켜기 전까지 닫혀 있어야 한다', () => {
    expect(createEmptyGalleryState().halls.photo).toEqual({ enabled: false, isPublic: false });
  });
});

describe('getLobbyHallAccess', () => {
  /** 커머셜이 켜진 설정입니다. 빈 설정은 사진관만 꺼져 있습니다. */
  const withCommission = () => createVisitor();

  it('켜진 관의 코드가 있으면, 로비의 그 문은 열려 있어야 한다', () => {
    const visitor = {
      ...withCommission(),
      heldTickets: [createTicket([{ artworkIds: null, hallId: 'commission' }])],
    };

    expect(getLobbyHallAccess(visitor, 'commission')).toBe('open');
  });

  it('켜진 관의 코드가 없으면, 로비의 그 문은 줄로 막혀 있어야 한다', () => {
    expect(getLobbyHallAccess(withCommission(), 'commission')).toBe('locked');
  });

  it('관리자가 끈 관이면, 코드가 있어도 로비의 그 문은 닫혀 있어야 한다', () => {
    const visitor = createVisitor([{ artworkIds: null, hallId: 'illustration' }]);
    visitor.state.halls.illustration.enabled = false;

    expect(getLobbyHallAccess(visitor, 'illustration')).toBe('closed');
  });

  it('설정을 읽지 못하면, 모든 문이 닫혀 있어야 한다', () => {
    expect(getLobbyHallAccess({ ...createVisitor(), state: null }, 'commission')).toBe('closed');
  });

  it('관리자는 끈 관도 들어갈 수 있어, 모든 문이 열려 있어야 한다', () => {
    const visitor = createVisitor([], true);
    visitor.state.halls.illustration.enabled = false;

    expect(getLobbyHallAccess(visitor, 'illustration')).toBe('open');
  });
});
