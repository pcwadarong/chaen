/* @vitest-environment node */

import {
  createArtworkUploadTargets,
  downloadGalleryArtworkFile,
  hasUploadedArtworkFiles,
  readGalleryStateForAdmin,
  removeGalleryArtworkFiles,
  updateGalleryState,
} from '@/entities/gallery/api/gallery-store';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import type { SavedGalleryState } from '@/entities/gallery/model/schema';
import { GALLERY_STALE_CODE, GalleryStaleError } from '@/entities/gallery/model/stale-error';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import {
  createPhotoUploadTargets,
  deletePhotoFiles,
  downloadPhotoFile,
  uploadPhotoFile,
} from '@/entities/hero-photo/api/manage-photo-files';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { hasPdfAttachment, removePdfAttachments } from '@/entities/pdf-file/api/pdf-attachment';
import {
  addArtworks,
  createTicket,
  deleteArtworks,
  deletePhotos,
  deleteTicket,
  loadGalleryState,
  loadPhotos,
  lockPhoto,
  moveArtworks,
  reissueTicket,
  reorderArtworks,
  requestArtworkUploads,
  requestPhotoUploads,
  savePlacement,
  setHallEnabled,
  setPhotoHall,
  unlockPhoto,
  updateArtworks,
  updatePhotos,
  updateTicket,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';
import { revalidatePath } from '@/shared/lib/cache/request-cache';

vi.mock('@/shared/lib/cache/request-cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/entities/gallery/api/gallery-store', () => ({
  createArtworkUploadTargets: vi.fn(),
  hasUploadedArtworkFiles: vi.fn(),
  downloadGalleryArtworkFile: vi.fn(),
  readGalleryStateForAdmin: vi.fn(),
  removeGalleryArtworkFiles: vi.fn(),
  updateGalleryState: vi.fn(),
}));
vi.mock('@/entities/hero-photo/api/list-photo-files', () => ({ listPhotoFiles: vi.fn() }));
vi.mock('@/entities/hero-photo/api/manage-photo-files', () => ({
  createPhotoUploadTargets: vi.fn(),
  deletePhotoFiles: vi.fn(),
  downloadPhotoFile: vi.fn(),
  uploadPhotoFile: vi.fn(),
}));
vi.mock('@/entities/pdf-file/api/pdf-attachment', () => ({
  hasPdfAttachment: vi.fn(),
  removePdfAttachments: vi.fn(),
}));
vi.mock('@/shared/lib/auth/require-admin', () => ({
  AdminAuthorizationError: class AdminAuthorizationError extends Error {},
  requireAdmin: vi.fn(),
}));

const PLACEMENT = { left1: 'first.jpg', left2: 'a.jpg', left3: 'last.jpg' };
const ID = '11111111-1111-4111-8111-111111111111';
const settings = {
  enabled: true,
  expiresOn: '2026-12-31',
  grants: [{ artworkIds: [ID], hallId: 'commission' as const }],
  label: '커미션 문의',
};

describe('manage-gallery-actions', () => {
  let state: SavedGalleryState;

  beforeEach(() => {
    vi.mocked(requireAdmin).mockReset();
    vi.mocked(removeGalleryArtworkFiles).mockReset();
    vi.mocked(createArtworkUploadTargets).mockReset();
    vi.mocked(readGalleryStateForAdmin).mockReset();
    state = { ...createEmptyGalleryState(), revision: 1 };
    vi.mocked(updateGalleryState)
      .mockReset()
      .mockImplementation(async (update, expectedRevision) => {
        if (expectedRevision !== undefined && expectedRevision !== state.revision) {
          throw new GalleryStaleError();
        }

        return (state = { ...(await update(state)), revision: state.revision + 1 });
      });
  });

  it.each([
    ['createTicket', createTicket, settings],
    ['updateTicket', updateTicket, { id: ID, patch: settings, revision: 1 }],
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
    ['updatePhotos', updatePhotos, [{ filePath: 'a.jpg', text: {} }]],
    ['requestPhotoUploads', requestPhotoUploads, 1],
    ['loadGalleryState', loadGalleryState, undefined],
    ['loadPhotos', loadPhotos, undefined],
    ['deletePhotos', deletePhotos, { filePaths: ['a.jpg'] }],
    ['setPhotoHall', setPhotoHall, { enabled: true, isPublic: true }],
    [
      'savePlacement',
      savePlacement,
      { hallId: 'photo', placement: { left1: 'a.jpg' }, revision: 1 },
    ],
    ['lockPhoto', lockPhoto, { filePath: 'a.jpg', height: 2, id: ID, placement: {}, width: 3 }],
    ['unlockPhoto', unlockPhoto, { id: ID, placement: {} }],
    ['deleteArtworks', deleteArtworks, { ids: [ID] }],
    ['moveArtworks', moveArtworks, { hallId: 'illustration', ids: [ID] }],
    ['reorderArtworks', reorderArtworks, { hallId: 'commission', ids: [ID] }],
  ])('관리자가 아니면, %s는 아무것도 저장하지 않아야 한다', async (_name, action, input) => {
    vi.mocked(requireAdmin).mockRejectedValue(new AdminAuthorizationError());

    expect((await action(input)).ok).toBe(false);
    expect(updateGalleryState).not.toHaveBeenCalled();
    expect(removeGalleryArtworkFiles).not.toHaveBeenCalled();
    expect(createArtworkUploadTargets).not.toHaveBeenCalled();
    expect(createPhotoUploadTargets).not.toHaveBeenCalled();
    expect(deletePhotoFiles).not.toHaveBeenCalled();
    expect(listPhotoFiles).not.toHaveBeenCalled();
    expect(readGalleryStateForAdmin).not.toHaveBeenCalled();
    expect(downloadPhotoFile).not.toHaveBeenCalled();
    expect(uploadPhotoFile).not.toHaveBeenCalled();
    expect(downloadGalleryArtworkFile).not.toHaveBeenCalled();
  });

  describe('사진을 코드로만 보게 하면', () => {
    const file = new Blob(['photo']);
    /** 브라우저가 줄여 올린 큰 이미지의 크기입니다. */
    const SIZE = { height: 2, width: 3 };
    const photo = {
      description: '설명',
      filePath: 'a.jpg',
      onHome: true,
      period: '2026',
      title: '제목',
      translations: {},
    };

    beforeEach(() => {
      vi.mocked(deletePhotoFiles).mockReset().mockResolvedValue(undefined);
      vi.mocked(removeGalleryArtworkFiles).mockResolvedValue(undefined);
      vi.mocked(readGalleryStateForAdmin).mockImplementation(async () => state);
      vi.mocked(uploadPhotoFile).mockReset();
      vi.mocked(downloadPhotoFile).mockReset().mockResolvedValue(file);
      vi.mocked(hasUploadedArtworkFiles).mockReset().mockResolvedValue(true);
      state = {
        ...state,
        // 설명을 쓴 적 없는 사진은 설정에 없습니다.
        photos: [photo, { ...photo, filePath: 'last.jpg' }],
        tickets: [],
      };
    });

    it('공개 파일을 지우고, 설명과 자리와 코드를 이어받아야 한다', async () => {
      await createTicket({ ...settings, grants: [{ artworkIds: ['a.jpg'], hallId: 'photo' }] });
      const result = await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT });

      expect(result.ok).toBe(true);
      expect(deletePhotoFiles).toHaveBeenCalledWith(['a.jpg']);
      expect(state.artworks).toMatchObject([{ hallId: 'photo', id: ID, title: '제목', width: 3 }]);
      expect(state.photos.map(({ filePath }) => filePath)).toEqual(['last.jpg']);
      expect(state.placements.photo).toEqual({ ...PLACEMENT, left2: ID });
      expect(state.tickets[0].grants[0].artworkIds).toEqual([ID]);
    });

    it('다른 탭에서 자리를 바꿨다면, 화면의 오래된 자리가 아니라 저장된 자리를 고쳐야 한다', async () => {
      state = { ...state, placements: { photo: { ...PLACEMENT, right1: 'last.jpg' } } };
      await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT });

      expect(state.placements.photo).toEqual({ ...PLACEMENT, left2: ID, right1: 'last.jpg' });
    });

    it('설정 저장도 되돌리기도 실패하면, 마지막 사본인 비공개 파일을 지우지 않고 이름을 알려야 한다', async () => {
      vi.mocked(updateGalleryState).mockRejectedValueOnce(new Error('storage'));
      vi.mocked(uploadPhotoFile).mockRejectedValueOnce(new Error('storage'));
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(removeGalleryArtworkFiles).mockClear();
      const result = await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT });

      expect(result).toMatchObject({ errorMessage: expect.stringContaining(ID), ok: false });
      expect(removeGalleryArtworkFiles).not.toHaveBeenCalled();
    });

    it('줄인 이미지가 올라오지 않았으면, 공개 파일을 지우지 않고 실패해야 한다', async () => {
      vi.mocked(hasUploadedArtworkFiles).mockResolvedValue(false);

      expect(
        (await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT })).ok,
      ).toBe(false);
      expect(deletePhotoFiles).not.toHaveBeenCalled();
      expect(state.photos.map(({ filePath }) => filePath)).toEqual(['a.jpg', 'last.jpg']);
    });

    it('공개 파일을 지우지 못하면, 잠갔다고 저장하지 않고 실패해야 한다', async () => {
      vi.mocked(deletePhotoFiles).mockRejectedValueOnce(new Error('storage'));

      expect(
        (await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT })).ok,
      ).toBe(false);
      expect(removeGalleryArtworkFiles).toHaveBeenCalledWith([ID]);
      expect(state.artworks).toEqual([]);
    });

    it('설정을 저장하지 못하면, 사진을 잃지 않게 공개 저장소로 되돌려야 한다', async () => {
      vi.mocked(updateGalleryState).mockRejectedValueOnce(new Error('storage'));

      expect(
        (await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT })).ok,
      ).toBe(false);
      expect(uploadPhotoFile).toHaveBeenCalledWith('a.jpg', file);
      expect(removeGalleryArtworkFiles).toHaveBeenCalledWith([ID]);
    });

    it('다시 누구나 보게 하면, 메인에는 걸지 않고 설명과 자리를 이어받아야 한다', async () => {
      await lockPhoto({ ...SIZE, filePath: 'a.jpg', id: ID, placement: PLACEMENT });
      vi.mocked(downloadGalleryArtworkFile).mockReset().mockResolvedValue(file);
      const result = await unlockPhoto({ id: ID, placement: { ...PLACEMENT, left2: ID } });
      const filePath = `${ID}-photo.jpg`;

      expect(result.ok).toBe(true);
      expect(state.artworks).toEqual([]);
      expect(state.photos.at(-1)).toMatchObject({ filePath, onHome: false, title: '제목' });
      expect(state.placements.photo).toEqual({ ...PLACEMENT, left2: filePath });
      expect(removeGalleryArtworkFiles).toHaveBeenCalledWith([ID]);
    });

    it('다른 관의 작품을 공개하라고 하면, 공개 저장소에 올리지 않고 실패해야 한다', async () => {
      await addArtworks({ hallId: 'commission', items: [{ height: 1, id: ID, width: 1 }] });
      vi.mocked(downloadGalleryArtworkFile).mockReset().mockResolvedValue(file);

      expect((await unlockPhoto({ id: ID, placement: {} })).ok).toBe(false);
      expect(uploadPhotoFile).not.toHaveBeenCalled();
      expect(state.artworks).toHaveLength(1);
    });
  });

  it('공개한 뒤 저장도 실패하고 파일도 끝내 못 거두면, 남은 공개 파일을 알려야 한다', async () => {
    vi.mocked(deletePhotoFiles).mockReset().mockRejectedValue(new Error('storage'));
    vi.mocked(downloadGalleryArtworkFile)
      .mockReset()
      .mockResolvedValue(new Blob(['photo']));
    vi.mocked(readGalleryStateForAdmin).mockImplementation(async () => state);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await addArtworks({ hallId: 'photo', items: [{ height: 1, id: ID, width: 1 }] });
    vi.mocked(updateGalleryState).mockRejectedValueOnce(new Error('storage'));
    const result = await unlockPhoto({ id: ID, placement: {} });

    expect(result).toMatchObject({
      errorMessage: expect.stringContaining(`${ID}-photo.jpg`),
      ok: false,
    });
    expect(deletePhotoFiles).toHaveBeenCalledTimes(3);
  });

  it('공개한 뒤 설정을 저장하지 못하면, 공개한 파일을 거두어야 한다', async () => {
    vi.mocked(deletePhotoFiles).mockReset().mockResolvedValue(undefined);
    vi.mocked(downloadGalleryArtworkFile)
      .mockReset()
      .mockResolvedValue(new Blob(['photo']));
    vi.mocked(readGalleryStateForAdmin).mockImplementation(async () => state);
    await addArtworks({ hallId: 'photo', items: [{ height: 1, id: ID, width: 1 }] });
    vi.mocked(updateGalleryState).mockRejectedValueOnce(new Error('storage'));

    expect((await unlockPhoto({ id: ID, placement: {} })).ok).toBe(false);
    expect(deletePhotoFiles).toHaveBeenCalledWith([`${ID}-photo.jpg`]);
    expect(state.artworks).toHaveLength(1);
  });

  it('한 관의 자리를 저장하면, 다른 관의 자리는 그대로 두어야 한다', async () => {
    await savePlacement({ hallId: 'commission', placement: { back1: ID }, revision: 1 });
    await savePlacement({ hallId: 'photo', placement: { left1: 'a.jpg' }, revision: 2 });

    expect(state.placements).toEqual({ commission: { back1: ID }, photo: { left1: 'a.jpg' } });
  });

  it('관을 켜고 끄면, 사진관의 상시 개방 설정은 그대로 두어야 한다', async () => {
    await setPhotoHall({ enabled: true, isPublic: true });
    await setHallEnabled({ enabled: false, hallId: 'photo' });

    expect(state.halls.photo).toEqual({ enabled: false, isPublic: true });
  });

  it('갤러리 상태 저장에 성공하면, 그 상태로 사진을 고르는 4개 언어 홈을 모두 다시 만들게 해야 한다', async () => {
    vi.mocked(revalidatePath).mockClear();

    await setHallEnabled({ enabled: false, hallId: 'commission' });

    expect(vi.mocked(revalidatePath).mock.calls.map(([path]) => path)).toEqual([
      '/ko',
      '/en',
      '/ja',
      '/fr',
    ]);
  });

  it('갤러리 상태 저장에 실패하면, 홈을 다시 만들게 하지 않아야 한다', async () => {
    vi.mocked(revalidatePath).mockClear();
    vi.mocked(updateGalleryState).mockRejectedValueOnce(new Error('storage'));

    expect((await setHallEnabled({ enabled: false, hallId: 'commission' })).ok).toBe(false);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('사진 하나의 설명을 저장하면, 순서와 다른 사진의 설명은 그대로여야 한다', async () => {
    const createPhoto = (filePath: string, title: string) => ({
      description: '',
      filePath,
      onHome: false,
      period: '',
      title,
      translations: {},
    });
    vi.mocked(listPhotoFiles).mockResolvedValueOnce(
      ['new.jpg', 'a.jpg', 'edited.jpg'].map(filePath => ({ filePath }) as PhotoFileItem),
    );
    state.photos = [createPhoto('a.jpg', '다른 화면에서 쓴 이름'), createPhoto('gone.jpg', '')];

    const { description, period, title, translations } = createPhoto('', '새 이름');
    await updatePhotos([
      { filePath: 'edited.jpg', text: { description, period, title, translations } },
    ]);

    expect(state.photos.map(photo => [photo.filePath, photo.title])).toEqual([
      ['a.jpg', '다른 화면에서 쓴 이름'],
      ['new.jpg', ''],
      ['edited.jpg', '새 이름'],
      ['gone.jpg', ''],
    ]);
  });

  it('비공개로 옮기는 중이라 파일이 먼저 사라진 사진도, 고친 설명을 저장해야 한다', async () => {
    const text = { description: '', period: '', title: '새 이름', translations: {} };
    vi.mocked(listPhotoFiles).mockResolvedValueOnce([]);
    state.photos = [{ ...text, filePath: 'a.jpg', onHome: true, title: '옛 이름' }];
    await updatePhotos([{ filePath: 'a.jpg', text }]);

    expect(state.photos).toEqual([{ ...text, filePath: 'a.jpg', onHome: true }]);
  });

  describe('코드에 이력서와 포트폴리오를 붙이면', () => {
    const OLD = '22222222-2222-4222-8222-222222222222';
    const NEW = '33333333-3333-4333-8333-333333333333';
    const attach = (id: string) => ({ portfolio: null, resume: { id, name: 'acme.pdf' } });

    beforeEach(() => {
      vi.mocked(hasPdfAttachment).mockReset().mockResolvedValue(true);
      vi.mocked(removePdfAttachments).mockReset().mockResolvedValue();
      state = {
        ...state,
        tickets: [
          {
            ...settings,
            code: 'ABCDE-12345',
            documents: attach(OLD),
            expiresTime: null,
            id: ID,
            passSecret: 'secret',
          },
        ],
      };
    });

    it('작품 없이 문서만 주는 코드도 만들 수 있어야 한다', async () => {
      const documents = { portfolio: null, resume: null };
      const result = await createTicket({ ...settings, documents, grants: [] });

      expect(result.ok).toBe(true);
      expect(state.tickets).toContainEqual(expect.objectContaining({ documents, grants: [] }));
    });

    it('작품도 문서도 없는 코드는 저장하지 않아야 한다', async () => {
      const before = state;

      expect((await createTicket({ ...settings, grants: [] })).ok).toBe(false);
      expect(
        (
          await updateTicket({
            id: ID,
            patch: { documents: null, grants: [] },
            revision: state.revision,
          })
        ).ok,
      ).toBe(false);
      expect(state).toBe(before);
    });

    it('파일이 저장소에 없으면, 코드를 저장하지 않고 다시 골라 달라고 알려야 한다', async () => {
      vi.mocked(hasPdfAttachment).mockResolvedValue(false);
      const before = state;
      const result = await createTicket({ ...settings, documents: attach(NEW) });

      expect(result).toMatchObject({
        errorMessage: '첨부한 파일을 찾지 못했어요. 파일을 다시 골라주세요.',
        ok: false,
      });
      expect(state).toBe(before);
    });

    it('다른 항목만 고치면, 붙인 파일을 그대로 둬야 한다', async () => {
      await updateTicket({ id: ID, patch: { label: '새 이름' }, revision: state.revision });

      expect(state.tickets[0]).toMatchObject({ documents: attach(OLD), label: '새 이름' });
      expect(removePdfAttachments).not.toHaveBeenCalled();
    });

    it.each([
      [
        '파일을 바꾸면',
        () =>
          updateTicket({
            id: ID,
            patch: { documents: attach(NEW) },
            revision: state.revision,
          }),
      ],
      ['코드를 지우면', () => deleteTicket({ id: ID })],
    ])('%s, 쓰지 않는 파일만 저장소에서 지워야 한다', async (_name, save) => {
      expect((await save()).ok).toBe(true);
      await vi.waitFor(() => expect(removePdfAttachments).toHaveBeenCalledWith([OLD]));
    });
  });

  describe('화면이 본 뒤로 다른 화면이 저장했으면', () => {
    const ticket = {
      ...settings,
      code: 'ABCDE-12345',
      documents: null,
      expiresTime: null,
      id: ID,
    };

    beforeEach(() => {
      state = {
        ...state,
        placements: { commission: { back1: ID } },
        revision: 5,
        tickets: [{ ...ticket, passSecret: 'secret' }],
      };
    });

    it.each([
      ['자리', () => savePlacement({ hallId: 'commission', placement: {}, revision: 4 })],
      [
        '볼 수 있는 작품',
        () =>
          updateTicket({
            id: ID,
            patch: { grants: [{ artworkIds: null, hallId: 'photo' }] },
            revision: 4,
          }),
      ],
    ])('%s 목록을 덮지 않고, 최신 내용이 필요하다고 알려야 한다', async (_name, save) => {
      const before = state;

      expect(await save()).toMatchObject({ errorCode: GALLERY_STALE_CODE, ok: false });
      expect(state).toBe(before);
    });

    it('코드를 끄는 것처럼 합칠 수 있는 값은 바로 저장해야 한다', async () => {
      const result = await updateTicket({ id: ID, patch: { enabled: false }, revision: 4 });

      expect(result.ok).toBe(true);
      expect(state.tickets[0]).toMatchObject({ enabled: false, grants: settings.grants });
    });

    it('최신 설정을 읽으면, 번호는 주고 서명 키는 빼야 한다', async () => {
      vi.mocked(readGalleryStateForAdmin).mockResolvedValueOnce(state);
      const { data } = await loadGalleryState();

      expect(data?.revision).toBe(5);
      expect(data?.tickets[0].passSecret).toBe('');
    });
  });

  it('번호 없이 자리를 저장하면, 저장하지 않고 새로고침하라고 알려야 한다', async () => {
    const result = await savePlacement({ hallId: 'photo', placement: {} });

    expect(result).toMatchObject({ errorMessage: expect.stringContaining('새로고침'), ok: false });
    expect(updateGalleryState).not.toHaveBeenCalled();
  });

  it('사진 파일을 지우지 못하면, 설명을 지우지 않고 실패해야 한다', async () => {
    vi.mocked(deletePhotoFiles).mockRejectedValueOnce(new Error('storage'));
    const photo = {
      description: '',
      filePath: 'a.jpg',
      onHome: true,
      period: '',
      title: '사진',
      translations: {},
    };
    state.photos = [photo];

    expect((await deletePhotos({ filePaths: ['a.jpg'] })).ok).toBe(false);
    expect(state.photos).toEqual([photo]);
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

  it('코드에서 바꾼 값만 보내면, 만료 시간과 사용 여부 같은 나머지는 그대로여야 한다', async () => {
    await createTicket({ ...settings, enabled: false, expiresTime: '18:00' });
    const [ticket] = state.tickets;

    expect(
      (await updateTicket({ id: ticket?.id, patch: { label: '새 이름' }, revision: 1 })).ok,
    ).toBe(true);
    expect(state.tickets).toEqual([{ ...ticket, label: '새 이름' }]);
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
    await deleteArtworks({ ids: [ID] });

    expect(state.tickets[0].grants[0].artworkIds).toEqual([]);
    expect(removeGalleryArtworkFiles).toHaveBeenCalledWith([ID]);
  });

  it('파일을 지우지 못해도, 작품은 목록에서 빠지고 삭제는 성공해야 한다', async () => {
    vi.mocked(removeGalleryArtworkFiles).mockRejectedValue(new Error('storage'));
    await addArtworks({ hallId: 'commission', items: [{ height: 1, id: ID, width: 1 }] });

    expect((await deleteArtworks({ ids: [ID] })).ok).toBe(true);
    expect(state.artworks).toEqual([]);
  });

  describe('작품이 여러 관에 걸려 있을 때', () => {
    const [first, second, third, other] = ['a', 'b', 'c', 'd'].map(
      letter => `${letter.repeat(8)}-1111-4111-8111-111111111111`,
    );
    const hallOrder = (hallId: string) =>
      state.artworks.filter(artwork => artwork.hallId === hallId).map(({ id }) => id);
    const add = (hallId: string, ids: string[]) =>
      addArtworks({ hallId, items: ids.map(id => ({ height: 1, id, width: 1 })) });

    beforeEach(async () => {
      await add('commission', [first, second, third]);
      await add('illustration', [other]);
    });

    it('순서를 바꾸면, 그 관의 순서만 바뀌어야 한다', async () => {
      await reorderArtworks({ hallId: 'commission', ids: [third, first, second] });

      expect(hallOrder('commission')).toEqual([third, first, second]);
      expect(hallOrder('illustration')).toEqual([other]);
    });

    it('요청에 없는 작품이 그사이 추가됐으면, 잃지 않고 뒤에 두어야 한다', async () => {
      await reorderArtworks({ hallId: 'commission', ids: [second, first] });

      expect(hallOrder('commission')).toEqual([second, first, third]);
    });

    it('다른 관으로 옮기면, 이전 관의 코드에서는 빠지고 전체 허용은 유지되어야 한다', async () => {
      await createTicket({
        ...settings,
        grants: [
          { artworkIds: [first, second], hallId: 'commission' },
          { artworkIds: null, hallId: 'illustration' },
        ],
      });
      await moveArtworks({ hallId: 'illustration', ids: [first] });

      expect(hallOrder('illustration')).toEqual([other, first]);
      expect(state.tickets[0].grants).toEqual([
        { artworkIds: [second], hallId: 'commission' },
        { artworkIds: null, hallId: 'illustration' },
      ]);
    });

    it('허용한 작품을 모두 옮겨도, 코드의 범위가 관 전체로 넓어지지 않아야 한다', async () => {
      await createTicket({
        ...settings,
        grants: [{ artworkIds: [first], hallId: 'commission' }],
      });
      await moveArtworks({ hallId: 'illustration', ids: [first] });

      expect(state.tickets[0].grants[0].artworkIds).toEqual([]);
    });

    it('여러 점을 지우면, 저장은 한 번만 일어나야 한다', async () => {
      vi.mocked(updateGalleryState).mockClear();
      await deleteArtworks({ ids: [first, third] });

      expect(updateGalleryState).toHaveBeenCalledTimes(1);
      expect(hallOrder('commission')).toEqual([second]);
    });
  });
});
