/* @vitest-environment node */

import {
  createArtworkUploadTargets,
  removeGalleryArtworkFiles,
  updateGalleryState,
} from '@/entities/gallery/api/gallery-store';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import type { GalleryState } from '@/entities/gallery/model/schema';
import {
  addArtworks,
  createTicket,
  deleteArtwork,
  deleteTicket,
  reissueTicket,
  requestArtworkUploads,
  setHallEnabled,
  updateArtworks,
  updateTicket,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';

vi.mock('@/entities/gallery/api/gallery-store', () => ({
  createArtworkUploadTargets: vi.fn(),
  removeGalleryArtworkFiles: vi.fn(),
  updateGalleryState: vi.fn(),
}));
vi.mock('@/shared/lib/auth/require-admin', () => ({
  AdminAuthorizationError: class AdminAuthorizationError extends Error {},
  requireAdmin: vi.fn(),
}));

const ID = '11111111-1111-4111-8111-111111111111';
const settings = {
  enabled: true,
  expiresOn: '2026-12-31',
  grants: [{ artworkIds: [ID], hallId: 'commission' as const }],
  label: '커미션 문의',
};

describe('manage-gallery-actions', () => {
  let state: GalleryState;

  beforeEach(() => {
    vi.mocked(requireAdmin).mockReset();
    vi.mocked(removeGalleryArtworkFiles).mockReset();
    vi.mocked(createArtworkUploadTargets).mockReset();
    state = createEmptyGalleryState();
    vi.mocked(updateGalleryState)
      .mockReset()
      .mockImplementation(async update => (state = await update(state)));
  });

  it.each([
    ['createTicket', createTicket, settings],
    ['updateTicket', updateTicket, { id: ID, settings }],
    ['reissueTicket', reissueTicket, { id: ID }],
    ['deleteTicket', deleteTicket, { id: ID }],
    ['setHallEnabled', setHallEnabled, { enabled: true, hallId: 'commission' }],
    ['requestArtworkUploads', requestArtworkUploads, 1],
    [
      'addArtworks',
      addArtworks,
      { hallId: 'commission', items: [{ height: 1, id: ID, width: 1 }] },
    ],
    ['updateArtworks', updateArtworks, [{ id: ID, text: {} }]],
    ['deleteArtwork', deleteArtwork, { id: ID }],
  ])('관리자가 아니면, %s는 아무것도 저장하지 않아야 한다', async (_name, action, input) => {
    vi.mocked(requireAdmin).mockRejectedValue(new AdminAuthorizationError());

    expect((await action(input)).ok).toBe(false);
    expect(updateGalleryState).not.toHaveBeenCalled();
    expect(removeGalleryArtworkFiles).not.toHaveBeenCalled();
    expect(createArtworkUploadTargets).not.toHaveBeenCalled();
  });

  it('같은 업로드를 두 번 추가해도, 작품은 한 번만 걸려야 한다', async () => {
    const input = { hallId: 'commission', items: [{ height: 1, id: ID, width: 1 }] };
    await addArtworks(input);
    await addArtworks(input);

    expect(state.artworks.map(({ id }) => id)).toEqual([ID]);
  });

  it('여러 작품의 설명을 한 번에 저장하면, 저장은 한 번만 일어나고 다른 작품은 그대로여야 한다', async () => {
    const ids = ['a', 'b', 'c'].map(letter => `${letter.repeat(8)}-1111-4111-8111-111111111111`);
    await addArtworks({
      hallId: 'commission',
      items: ids.map(id => ({ height: 1, id, width: 1 })),
    });
    vi.mocked(updateGalleryState).mockClear();

    await updateArtworks(
      ids.slice(0, 2).map(id => ({
        id,
        text: { description: '', period: '', title: `이름 ${id[0]}`, translations: {} },
      })),
    );

    expect(updateGalleryState).toHaveBeenCalledTimes(1);
    expect(state.artworks.map(({ title }) => title)).toEqual(['이름 a', '이름 b', '']);
  });

  it.each([0, 51, 1.5])('업로드 주소를 %s개 요청하면, 만들지 않아야 한다', async count => {
    expect((await requestArtworkUploads(count)).ok).toBe(false);
    expect(createArtworkUploadTargets).not.toHaveBeenCalled();
  });

  it('코드를 만들면, 입력한 권한과 만료일이 저장되고 서명 키는 응답에서 빠져야 한다', async () => {
    const result = await createTicket(settings);

    expect(state.tickets[0]).toMatchObject(settings);
    expect(state.tickets[0].passSecret.length).toBeGreaterThanOrEqual(32);
    expect(result.data?.tickets[0].passSecret).toBe('');
  });

  it('볼 수 있는 관이 하나도 없으면, 코드를 만들지 않아야 한다', async () => {
    const result = await createTicket({ ...settings, grants: [] });

    expect(result.ok).toBe(false);
    expect(state.tickets).toEqual([]);
  });

  it('코드를 재발급하면, 코드와 서명 키가 모두 바뀌어야 한다', async () => {
    await createTicket(settings);
    const [before] = state.tickets;
    await reissueTicket({ id: before.id });

    expect(state.tickets[0].code).not.toBe(before.code);
    expect(state.tickets[0].passSecret).not.toBe(before.passSecret);
  });

  it('고른 작품이 삭제되면, 코드의 범위는 전체가 아니라 빈 목록이 되어야 한다', async () => {
    await createTicket(settings);
    await deleteArtwork({ id: ID });

    expect(state.tickets[0].grants[0].artworkIds).toEqual([]);
    expect(removeGalleryArtworkFiles).toHaveBeenCalledWith(ID);
  });
});
