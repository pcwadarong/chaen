/* @vitest-environment node */

import {
  addGalleryPass,
  createGallerySecret,
  createTicketCode,
  findTicketByCode,
  GALLERY_PASS_MAX_AGE_SECONDS,
  isTicketUsable,
  readHeldTickets,
} from '@/entities/gallery/lib/gallery-secret';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

const NOW = Date.parse('2026-12-01T00:00:00+09:00');

const createTicket = (patch: Partial<GalleryTicket> = {}): GalleryTicket => ({
  code: 'ABCDE-FGHJK',
  documents: null,
  enabled: true,
  expiresOn: null,
  expiresTime: null,
  grants: [{ artworkIds: null, hallId: 'illustration' }],
  id: '11111111-1111-4111-8111-111111111111',
  label: '테스트',
  passSecret: createGallerySecret(),
  ...patch,
});

describe('createTicketCode', () => {
  it('코드를 만들 때, 헷갈리는 글자가 없는 5자리 두 묶음이어야 한다', () => {
    for (let index = 0; index < 200; index += 1) {
      expect(createTicketCode()).toMatch(/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
    }
  });
});

describe('isTicketUsable', () => {
  it('만료일 당일 한국 시각 23시 59분이면, 코드는 유효해야 한다', () => {
    const now = Date.parse('2026-12-31T23:59:00+09:00');
    expect(isTicketUsable({ enabled: true, expiresOn: '2026-12-31' }, now)).toBe(true);
  });

  it('만료일 다음 날 한국 시각 0시이면, 코드는 무효여야 한다', () => {
    const now = Date.parse('2027-01-01T00:00:00+09:00');
    expect(isTicketUsable({ enabled: true, expiresOn: '2026-12-31' }, now)).toBe(false);
  });

  it('코드가 꺼져 있으면, 만료일이 남아도 무효여야 한다', () => {
    expect(isTicketUsable({ enabled: false, expiresOn: '2099-01-01' }, NOW)).toBe(false);
  });
});

describe('findTicketByCode', () => {
  it.each(['ABCDE-FGHJK', ' abcde-fghjk ', 'abcdefghjk'])(
    '입력이 "%s"처럼 표기만 다르면, 같은 코드로 찾아야 한다',
    input => {
      const ticket = createTicket();
      expect(findTicketByCode([ticket], input, NOW)).toBe(ticket);
    },
  );

  it.each(['', '-', 'ABCDE-FGHJX', 'ABCDE'])('입력이 "%s"이면, 찾지 못해야 한다', input => {
    expect(findTicketByCode([createTicket()], input, NOW)).toBeNull();
  });

  it('코드가 만료되었으면, 정확히 입력해도 찾지 못해야 한다', () => {
    expect(
      findTicketByCode([createTicket({ expiresOn: '2026-11-30' })], 'ABCDE-FGHJK', NOW),
    ).toBeNull();
  });
});

describe('readHeldTickets', () => {
  it('발급한 입장권이면, 해당 코드를 돌려줘야 한다', () => {
    const ticket = createTicket();
    expect(readHeldTickets(addGalleryPass(undefined, ticket, NOW), [ticket], NOW)).toEqual([
      ticket,
    ]);
  });

  it('다른 코드의 서명을 붙여 넣으면, 입장권을 인정하지 않아야 한다', () => {
    const ticket = createTicket();
    const other = createTicket({ id: '22222222-2222-4222-8222-222222222222' });
    const forged = addGalleryPass(undefined, other, NOW).replace(other.id, ticket.id);
    expect(readHeldTickets(forged, [ticket, other], NOW)).toEqual([]);
  });

  it('입장권의 만료 시각을 늘리면, 서명이 맞지 않아 인정하지 않아야 한다', () => {
    const ticket = createTicket();
    const [id, expiresAt, signature] = addGalleryPass(undefined, ticket, NOW).split('.');
    expect(readHeldTickets(`${id}.${Number(expiresAt) + 1}.${signature}`, [ticket], NOW)).toEqual(
      [],
    );
  });

  it('입장권 유효 기간이 지나면, 인정하지 않아야 한다', () => {
    const ticket = createTicket();
    const pass = addGalleryPass(undefined, ticket, NOW);
    expect(readHeldTickets(pass, [ticket], NOW + GALLERY_PASS_MAX_AGE_SECONDS * 1000)).toEqual([]);
  });

  it.each([
    ['꺼지면', { enabled: false }],
    ['만료되면', { expiresOn: '2026-11-30' }],
    ['재발급되면', { passSecret: createGallerySecret() }],
  ])('입장한 뒤 코드가 %s, 이미 받은 입장권도 무효여야 한다', (_label, patch) => {
    const ticket = createTicket();
    const pass = addGalleryPass(undefined, ticket, NOW);
    expect(readHeldTickets(pass, [{ ...ticket, ...patch }], NOW)).toEqual([]);
  });

  it('두 번째 코드를 입력하면, 먼저 받은 입장권도 유지하고 나중 코드를 앞에 둬야 한다', () => {
    const first = createTicket();
    const second = createTicket({ id: '22222222-2222-4222-8222-222222222222' });
    const pass = addGalleryPass(addGalleryPass(undefined, first, NOW), second, NOW);
    expect(readHeldTickets(pass, [first, second], NOW)).toEqual([second, first]);
  });

  it.each([undefined, '', '~~', 'a.b.c', 'x'])('쿠키가 %s이면, 빈 목록이어야 한다', cookie => {
    expect(readHeldTickets(cookie, [createTicket()], NOW)).toEqual([]);
  });
});
