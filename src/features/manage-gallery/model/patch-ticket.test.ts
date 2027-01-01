import { pickTicketChanges } from '@/features/manage-gallery/model/patch-ticket';

vi.mock('@/features/manage-gallery/api/manage-gallery-actions', () => ({ updateTicket: vi.fn() }));

const initial = {
  documents: null,
  enabled: true,
  expiresOn: '2026-12-31',
  expiresTime: '18:00',
  grants: [{ artworkIds: null, hallId: 'commission' as const }],
  label: '커미션 문의',
};

describe('pickTicketChanges', () => {
  it('아무것도 바꾸지 않으면, 저장할 항목이 없어야 한다', () => {
    expect(pickTicketChanges(initial, initial)).toEqual({});
  });

  it('이름만 바꾸면, 사용 여부를 함께 보내지 않아야 한다', () => {
    expect(pickTicketChanges(initial, { ...initial, label: '새 이름' })).toEqual({
      label: '새 이름',
    });
  });

  it('문서를 받게 하면, 문서 설정만 담아야 한다', () => {
    const documents = { portfolio: null, resume: null };

    expect(pickTicketChanges(initial, { ...initial, documents })).toEqual({ documents });
  });

  it('만료일만 바꾸면, 시간도 함께 담아야 한다', () => {
    expect(pickTicketChanges(initial, { ...initial, expiresOn: '2027-01-31' })).toEqual({
      expiresOn: '2027-01-31',
      expiresTime: '18:00',
    });
  });
});
