'use server';

import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import {
  createArtworkUploadTargets,
  downloadGalleryArtworkFile,
  hasUploadedArtworkFiles,
  readGalleryStateForAdmin,
  removeGalleryArtworkFiles,
  updateGalleryState,
} from '@/entities/gallery/api/gallery-store';
import { createGallerySecret, createTicketCode } from '@/entities/gallery/lib/gallery-secret';
import { mergePhotos } from '@/entities/gallery/lib/merge-photos';
import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  EMPTY_TICKET_MESSAGE,
  GALLERY_UPLOAD_LIMIT,
  galleryArtworkTextSchema,
  galleryNewTicketSchema,
  type GalleryPlacement,
  galleryPlacementSchema,
  type GalleryState,
  type GalleryTicket,
  galleryTicketPatchSchema,
  type GalleryUploadTarget,
  opensAnything,
  type SavedGalleryState,
  type TicketDocuments,
} from '@/entities/gallery/model/schema';
import { GALLERY_STALE_CODE, GalleryStaleError } from '@/entities/gallery/model/stale-error';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import {
  createPhotoUploadTargets,
  deletePhotoFiles,
  downloadPhotoFile,
  uploadPhotoFile,
} from '@/entities/hero-photo/api/manage-photo-files';
import { buildUnlockedPhotoPath } from '@/entities/hero-photo/lib/build-unlocked-photo-path';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { hasPdfAttachment, removePdfAttachments } from '@/entities/pdf-file/api/pdf-attachment';
import { locales } from '@/i18n/routing';
import {
  type ActionResult,
  createActionFailure,
  createActionSuccess,
} from '@/shared/lib/action/action-result';
import { validateActionInput } from '@/shared/lib/action/validate-action-input';
import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';
import { revalidatePath } from '@/shared/lib/cache/request-cache';
import { runAfterResponse } from '@/shared/lib/http/run-after-response';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';

const idSchema = z.object({ id: z.uuid() });
const photoHallSchema = z.object({ enabled: z.boolean(), isPublic: z.boolean() });
const hallSchema = z.object({ enabled: z.boolean(), hallId: z.enum(GALLERY_HALL_IDS) });
/** 화면이 마지막으로 받은 설정의 번호입니다. 배포 전에 연 화면은 이 값을 보내지 않습니다. */
const revisionSchema = z.number('화면을 새로고침한 뒤 다시 저장해주세요.').int().nonnegative();
const updateTicketSchema = z.object({
  id: z.uuid(),
  patch: galleryTicketPatchSchema,
  revision: revisionSchema,
});
const uploadCountSchema = z.number().int().min(1).max(GALLERY_UPLOAD_LIMIT);
const addArtworksSchema = z.object({
  hallId: z.enum(GALLERY_HALL_IDS),
  items: z
    .array(
      z.object({
        height: z.number().int().positive(),
        id: z.uuid(),
        width: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(GALLERY_UPLOAD_LIMIT),
});
const updateArtworksSchema = z
  .array(z.object({ id: z.uuid(), text: galleryArtworkTextSchema }))
  .min(1);

const artworkIdsSchema = z.object({ ids: z.array(z.uuid()).min(1) });
const hallArtworksSchema = artworkIdsSchema.extend({ hallId: z.enum(GALLERY_HALL_IDS) });

const photoPathSchema = z.string().min(1).max(300);
const updatePhotosSchema = z
  .array(z.object({ filePath: photoPathSchema, text: galleryArtworkTextSchema }))
  .min(1);
const photoPathsSchema = z.object({ filePaths: z.array(photoPathSchema).min(1) });
/** 옮기면 이름이 바뀌므로, 열어 둔 화면이 따라갈 수 있게 새 이름을 브라우저가 정합니다. */
const lockPhotoSchema = z.object({
  filePath: photoPathSchema,
  height: z.number().int().positive(),
  id: z.uuid(),
  placement: galleryPlacementSchema,
  width: z.number().int().positive(),
});
const unlockPhotoSchema = z.object({ id: z.uuid(), placement: galleryPlacementSchema });
const placementSchema = z.object({
  hallId: z.enum(['commission', 'illustration', 'photo']),
  placement: galleryPlacementSchema,
  revision: revisionSchema,
});

type GalleryActionResult = Promise<ActionResult<SavedGalleryState>>;

/** 관리자가 직접 손봐야 하는 실패입니다. 뭉뚱그린 문구 대신 이 문구를 그대로 보여줍니다. */
class GalleryRecoveryError extends Error {}

/**
 * 관리자 확인, 입력 검증, 실패 메시지를 공통으로 처리합니다.
 */
const runAdminAction = async <TInput, TResult>(
  schema: z.ZodType<TInput>,
  input: unknown,
  action: (data: TInput) => Promise<TResult>,
): Promise<ActionResult<TResult>> => {
  try {
    await requireAdmin({ onUnauthorized: 'throw' });

    const validation = validateActionInput(schema, input);
    if (!validation.ok) return createActionFailure(validation.errorMessage);

    return createActionSuccess(await action(validation.data));
  } catch (error) {
    if (error instanceof AdminAuthorizationError) {
      return createActionFailure('관리자만 변경할 수 있습니다.');
    }
    if (error instanceof GalleryStaleError) {
      return createActionFailure('다른 화면에서 바뀐 내용이 있어요.', GALLERY_STALE_CODE);
    }
    if (error instanceof GalleryRecoveryError) {
      console.error('[gallery] 관리자 확인이 필요한 실패', error);
      return createActionFailure(error.message);
    }

    console.error('[gallery] 관리자 변경 실패', error);
    return createActionFailure('저장하지 못했습니다. 잠시 후 다시 시도해주세요.');
  }
};

/**
 * 브라우저로 보내기 전에 입장권 서명 키를 뺍니다.
 */
const hidePassSecrets = (state: SavedGalleryState): SavedGalleryState => ({
  ...state,
  tickets: state.tickets.map(ticket => ({ ...ticket, passSecret: '' })),
});

/**
 * 상태를 바꾸고, 입장권 서명 키를 뺀 새 상태를 돌려줍니다.
 */
const runGalleryAction = <T>(
  schema: z.ZodType<T>,
  input: unknown,
  action: (data: T) => Promise<SavedGalleryState>,
): GalleryActionResult =>
  runAdminAction(schema, input, async data => {
    const state = await action(data);
    // 홈은 정적 페이지라 갤러리 상태로 고른 hero 사진이 빌드 때 값으로 남는다. 다시 만들게 해야 바뀐 사진이 보인다
    locales.forEach(locale => revalidatePath(buildLocalizedPathname({ locale })));

    return hidePassSecrets(state);
  });

/**
 * 코드에 붙인 파일의 id를 모읍니다.
 */
const listAttachmentIds = (tickets: readonly Pick<GalleryTicket, 'documents'>[]): string[] =>
  tickets.flatMap(({ documents }) =>
    [documents?.resume?.id, documents?.portfolio?.id].filter(id => id !== undefined),
  );

/**
 * 코드에 적을 첨부 파일이 저장소에 있는지 확인합니다. 없는 채로 저장하면 받는 사람의 버튼만 조용히 사라집니다.
 */
const requireAttachments = async (documents: TicketDocuments | null | undefined) => {
  const found = await Promise.all(
    listAttachmentIds([{ documents: documents ?? null }]).map(hasPdfAttachment),
  );
  if (found.includes(false)) {
    throw new GalleryRecoveryError('첨부한 파일을 찾지 못했어요. 파일을 다시 골라주세요.');
  }
};

/**
 * 코드 목록을 바꾸고, 어느 코드에도 남지 않은 첨부 파일을 지웁니다.
 * 파일은 저장이 끝난 뒤에 지웁니다. 먼저 지우면 저장에 실패했을 때 코드만 남아 받을 파일이 없어집니다.
 */
const updateTickets = async (
  update: (tickets: GalleryTicket[]) => GalleryTicket[],
  expectedRevision?: number,
): Promise<SavedGalleryState> => {
  let previousIds: string[] = [];
  const saved = await updateGalleryState(state => {
    previousIds = listAttachmentIds(state.tickets);

    return { ...state, tickets: update(state.tickets) };
  }, expectedRevision);
  const keptIds = new Set(listAttachmentIds(saved.tickets));
  const droppedIds = previousIds.filter(id => !keptIds.has(id));
  if (droppedIds.length > 0) runAfterResponse(() => removePdfAttachments(droppedIds));

  return saved;
};

/**
 * 코드 하나만 바꾼 새 상태를 저장합니다.
 */
const patchTicket = (
  id: string,
  patch: Partial<GalleryTicket>,
  expectedRevision?: number,
): Promise<SavedGalleryState> =>
  updateTickets(
    tickets =>
      tickets.map(ticket => {
        if (ticket.id !== id) return ticket;
        const next = { ...ticket, ...patch };
        if (!opensAnything(next)) throw new GalleryRecoveryError(EMPTY_TICKET_MESSAGE);

        return next;
      }),
    expectedRevision,
  );

/** 관 전체를 켜거나 끕니다. 끄면 코드가 있는 방문자도 바로 볼 수 없습니다. */
export const setHallEnabled = async (input: unknown): GalleryActionResult =>
  runGalleryAction(hallSchema, input, ({ enabled, hallId }) =>
    updateGalleryState(state => ({
      ...state,
      halls: { ...state.halls, [hallId]: { ...state.halls[hallId], enabled } },
    })),
  );

/** 사진관을 누구에게 열지 정합니다. */
export const setPhotoHall = async (input: unknown): GalleryActionResult =>
  runGalleryAction(photoHallSchema, input, photo =>
    updateGalleryState(state => ({ ...state, halls: { ...state.halls, photo } })),
  );

/** 볼 수 있는 범위와 받을 문서, 만료일을 가진 새 코드를 만듭니다. */
export const createTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(galleryNewTicketSchema, input, async settings => {
    await requireAttachments(settings.documents);

    return updateTickets(tickets => [
      {
        ...settings,
        code: createTicketCode(),
        id: randomUUID(),
        passSecret: createGallerySecret(),
      },
      ...tickets,
    ]);
  });

/**
 * 코드의 이름, 범위, 문서, 만료일, 사용 여부 중 받은 값만 바꿉니다. 이미 들어온 방문자에게도 바로 적용됩니다.
 * 범위와 문서는 통째로 바꾸므로, 화면이 최신 설정을 보고 있을 때만 저장합니다.
 */
export const updateTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(updateTicketSchema, input, async ({ id, patch, revision }) => {
    await requireAttachments(patch.documents);
    const replacesWhole = patch.grants !== undefined || patch.documents !== undefined;

    return patchTicket(id, patch, replacesWhole ? revision : undefined);
  });

/** 코드를 새로 만들고, 이전 코드로 들어온 방문자를 모두 내보냅니다. */
export const reissueTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(idSchema, input, ({ id }) =>
    patchTicket(id, { code: createTicketCode(), passSecret: createGallerySecret() }),
  );

/** 코드와 코드에 붙인 파일을 지웁니다. 이 코드로 들어온 방문자도 바로 볼 수 없습니다. */
export const deleteTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(idSchema, input, ({ id }) =>
    updateTickets(tickets => tickets.filter(ticket => ticket.id !== id)),
  );

/** 올릴 작품마다 새 id와 저장 경로를 만듭니다. 파일은 브라우저가 줄여서 따로 올립니다. */
export const requestArtworkUploads = async (
  count: unknown,
): Promise<ActionResult<GalleryUploadTarget[]>> =>
  runAdminAction(uploadCountSchema, count, async validCount =>
    createArtworkUploadTargets(validCount),
  );

/**
 * 올린 작품을 전시 목록에 한 번에 추가합니다.
 * 응답을 받지 못해 다시 요청해도 같은 작품이 두 번 걸리지 않습니다.
 */
export const addArtworks = async (input: unknown): GalleryActionResult =>
  runGalleryAction(addArtworksSchema, input, ({ hallId, items }) =>
    updateGalleryState(state => {
      const existingIds = new Set(state.artworks.map(({ id }) => id));
      const createdAt = new Date().toISOString();

      return {
        ...state,
        artworks: [
          ...state.artworks,
          ...items
            .filter(({ id }) => !existingIds.has(id))
            .map(item => ({
              ...item,
              contentType: 'image/jpeg' as const,
              createdAt,
              description: '',
              hallId,
              period: '',
              title: '',
              translations: {},
            })),
        ],
      };
    }),
  );

/** 여러 작품의 이름, 기간, 설명을 한 번에 바꿉니다. */
export const updateArtworks = async (input: unknown): GalleryActionResult =>
  runGalleryAction(updateArtworksSchema, input, items => {
    const textById = new Map(items.map(({ id, text }) => [id, text]));

    return updateGalleryState(state => ({
      ...state,
      artworks: state.artworks.map(artwork => ({ ...artwork, ...textById.get(artwork.id) })),
    }));
  });

/**
 * 코드의 허용 목록에서 작품을 뺍니다.
 * 빈 배열이 되어도 `null`로 바꾸지 않습니다. `null`은 관 전체를 뜻합니다.
 */
const dropFromGrants = (
  tickets: GalleryTicket[],
  ids: ReadonlySet<string>,
  keepHallId?: GalleryHallId,
): GalleryTicket[] =>
  tickets.map(ticket => ({
    ...ticket,
    grants: ticket.grants.map(grant =>
      grant.artworkIds === null || grant.hallId === keepHallId
        ? grant
        : { ...grant, artworkIds: grant.artworkIds.filter(id => !ids.has(id)) },
    ),
  }));

/**
 * 관 안의 전시 순서를 바꿉니다.
 * 다른 화면에서 그사이 추가된 작품은 요청에 없으므로 뒤에 그대로 둡니다.
 */
export const reorderArtworks = async (input: unknown): GalleryActionResult =>
  runGalleryAction(hallArtworksSchema, input, ({ hallId, ids }) =>
    updateGalleryState(state => {
      const orderById = new Map(ids.map((id, index) => [id, index]));
      const ordered = state.artworks
        .filter(artwork => artwork.hallId === hallId)
        .sort(
          (left, right) =>
            (orderById.get(left.id) ?? ids.length) - (orderById.get(right.id) ?? ids.length),
        );

      return {
        ...state,
        artworks: [...state.artworks.filter(artwork => artwork.hallId !== hallId), ...ordered],
      };
    }),
  );

/**
 * 작품을 다른 관의 맨 뒤로 옮깁니다.
 * 이전 관을 허용한 코드에서는 빠집니다. 새 관에서 볼 수 있는지는 새 관의 권한이 정합니다.
 */
export const moveArtworks = async (input: unknown): GalleryActionResult =>
  runGalleryAction(hallArtworksSchema, input, ({ hallId, ids }) =>
    updateGalleryState(state => {
      const idSet = new Set(ids);

      return {
        ...state,
        artworks: [
          ...state.artworks.filter(({ id }) => !idSet.has(id)),
          ...state.artworks
            .filter(({ id }) => idSet.has(id))
            .map(artwork => ({ ...artwork, hallId })),
        ],
        tickets: dropFromGrants(state.tickets, idSet, hallId),
      };
    }),
  );

/**
 * 작품을 전시 목록에서 먼저 빼고 이미지 파일을 지웁니다.
 * 목록에서 빠지면 아무도 볼 수 없으므로, 파일을 지우지 못해도 삭제는 성공으로 봅니다.
 */
export const deleteArtworks = async (input: unknown): GalleryActionResult =>
  runGalleryAction(artworkIdsSchema, input, async ({ ids }) => {
    const idSet = new Set(ids);
    const nextState = await updateGalleryState(state => ({
      ...state,
      artworks: state.artworks.filter(({ id }) => !idSet.has(id)),
      tickets: dropFromGrants(state.tickets, idSet),
    }));

    try {
      await removeGalleryArtworkFiles(ids);
    } catch (error) {
      console.error('[gallery] 작품 파일을 지우지 못했습니다.', error);
    }

    return nextState;
  });

/**
 * 여러 사진의 이름, 기간, 설명을 한 번에 바꿉니다.
 * 설정에 없던 사진 하나만 적으면 그 사진이 맨 앞으로 옵니다. 저장소의 목록과 합쳐 순서를 모두 적습니다.
 */
export const updatePhotos = async (input: unknown): GalleryActionResult =>
  runGalleryAction(updatePhotosSchema, input, async items => {
    const files = (await listPhotoFiles()).map(({ filePath }) => ({ filePath }));
    const filePaths = new Set(files.map(({ filePath }) => filePath));
    const textByPath = new Map(items.map(({ filePath, text }) => [filePath, text]));

    return updateGalleryState(state => ({
      ...state,
      photos: [
        ...mergePhotos(files, state.photos).map(photo => ({
          ...photo,
          ...textByPath.get(photo.filePath),
        })),
        // 비공개로 옮기는 중인 사진은 파일이 먼저 사라집니다. 그 글도 바꿔야 옮긴 뒤에 남습니다.
        ...state.photos
          .filter(({ filePath }) => !filePaths.has(filePath))
          .map(photo => ({ ...photo, ...textByPath.get(photo.filePath) })),
      ],
    }));
  });

/** 올릴 사진마다 겹치지 않는 공개 저장소 이름을 만듭니다. */
export const requestPhotoUploads = async (
  count: unknown,
): Promise<ActionResult<GalleryUploadTarget[]>> =>
  runAdminAction(uploadCountSchema, count, async validCount =>
    createPhotoUploadTargets(validCount).map(slot => ({
      full: slot,
      id: slot.path,
      wall: slot,
    })),
  );

/** 다른 화면이 저장한 내용까지 담긴 최신 설정을 읽습니다. */
export const loadGalleryState = async (): GalleryActionResult =>
  runAdminAction(z.undefined(), undefined, async () =>
    hidePassSecrets(await readGalleryStateForAdmin()),
  );

/** 저장소의 사진 목록을 다시 읽습니다. */
export const loadPhotos = async (): Promise<ActionResult<PhotoFileItem[]>> =>
  runAdminAction(z.undefined(), undefined, () => listPhotoFiles());

/**
 * 사진 파일을 먼저 지우고 설명을 지웁니다.
 * 파일이 남으면 설명이 없는 사진으로 다시 나타나므로, 파일을 지우지 못하면 실패로 봅니다.
 */
export const deletePhotos = async (input: unknown): GalleryActionResult =>
  runGalleryAction(photoPathsSchema, input, async ({ filePaths }) => {
    await deletePhotoFiles(filePaths);

    return updateGalleryState(state => ({
      ...state,
      photos: state.photos.filter(({ filePath }) => !filePaths.includes(filePath)),
      tickets: dropFromGrants(state.tickets, new Set(filePaths)),
    }));
  });

/** 관의 자리에 걸린 작품을 통째로 저장합니다. 화면이 최신 설정을 보고 있을 때만 저장합니다. */
export const savePlacement = async (input: unknown): GalleryActionResult =>
  runGalleryAction(placementSchema, input, ({ hallId, placement, revision }) =>
    updateGalleryState(
      state => ({ ...state, placements: { ...state.placements, [hallId]: placement } }),
      revision,
    ),
  );

/**
 * 자리와 코드에 적힌 사진의 이름을 바꿉니다.
 * 저장된 자리가 있으면 그것을 고칩니다. 화면의 자리는 다른 탭에서 바꾼 것보다 오래됐을 수 있습니다.
 * 자리를 정한 적이 없으면 설정에 없으므로, 관리자가 보고 있던 자리를 받아 적습니다.
 */
const renamePhoto = (
  state: GalleryState,
  placement: GalleryPlacement,
  from: string,
  to: string,
): GalleryState => ({
  ...state,
  placements: {
    ...state.placements,
    photo: Object.fromEntries(
      Object.entries(state.placements.photo ?? placement).map(([slotId, id]) => [
        slotId,
        id === from ? to : id,
      ]),
    ),
  },
  tickets: state.tickets.map(ticket => ({
    ...ticket,
    grants: ticket.grants.map(grant => ({
      ...grant,
      artworkIds: grant.artworkIds?.map(id => (id === from ? to : id)) ?? null,
    })),
  })),
});

/**
 * 사진을 비공개 저장소로 옮겨 코드로만 볼 수 있게 합니다. 두 크기의 이미지는 브라우저가 먼저
 * 줄여 `id` 자리에 올려 두고, 여기서는 목록을 옮기고 공개 파일을 지웁니다.
 * 공개 파일을 지우지 못하면 실패로 봅니다. 파일이 남으면 주소를 아는 사람이 계속 볼 수 있습니다.
 */
export const lockPhoto = async (input: unknown): GalleryActionResult =>
  runGalleryAction(lockPhotoSchema, input, async ({ filePath, height, id, placement, width }) => {
    // 브라우저가 줄여 올린 두 크기가 없으면, 옮긴 뒤 감상 화면이 빈 칸이 됩니다.
    if (!(await hasUploadedArtworkFiles(id))) {
      throw new Error('[gallery] 비공개 사진 파일이 올라오지 않았습니다.');
    }
    const image = { contentType: 'image/jpeg' as const, height, width };
    // 저장하지 못하면 공개 저장소로 되돌려야 해서, 지우기 전에 원본을 들고 있습니다.
    let file: Blob;

    try {
      file = await downloadPhotoFile(filePath);
      await deletePhotoFiles([filePath]);
    } catch (error) {
      await removeGalleryArtworkFiles([id]).catch(() => undefined);
      throw error;
    }

    try {
      return await updateGalleryState(state => {
        const photo = state.photos.find(candidate => candidate.filePath === filePath);

        return {
          ...renamePhoto(state, placement, filePath, id),
          artworks: [
            ...state.artworks,
            {
              ...image,
              createdAt: new Date().toISOString(),
              description: photo?.description ?? '',
              hallId: 'photo' as const,
              id,
              period: photo?.period ?? '',
              title: photo?.title ?? '',
              translations: photo?.translations ?? {},
            },
          ],
          photos: state.photos.filter(candidate => candidate.filePath !== filePath),
        };
      });
    } catch (error) {
      // 저장하지 못하면 사진이 어느 목록에도 없게 되므로, 공개 저장소로 되돌립니다.
      // 되돌리지도 못하면 비공개 복사본이 마지막 사본이라 지우지 않고, 찾을 수 있게 이름을 알립니다.
      try {
        await uploadPhotoFile(filePath, file);
      } catch (restoreError) {
        console.error('[gallery] 사진을 되돌리지 못했습니다.', { filePath, id }, restoreError);
        throw new GalleryRecoveryError(
          `사진을 되돌리지 못했습니다. 비공개 저장소에 ${id} 이름으로 남아 있습니다.`,
        );
      }
      await removeGalleryArtworkFiles([id]).catch(() => undefined);
      throw error;
    }
  });

/**
 * 코드로만 보던 사진을 공개 저장소로 옮겨 누구나 볼 수 있게 합니다. 메인에는 걸지 않습니다.
 */
export const unlockPhoto = async (input: unknown): GalleryActionResult =>
  runGalleryAction(unlockPhotoSchema, input, async ({ id, placement }) => {
    // 다른 관의 비공개 그림을 잠깐이라도 공개하지 않도록, 올리기 전에 확인합니다.
    const { artworks } = await readGalleryStateForAdmin();
    if (!artworks.some(artwork => artwork.id === id && artwork.hallId === 'photo')) {
      throw new Error('[gallery] 사진관의 사진이 아닙니다.');
    }

    const filePath = buildUnlockedPhotoPath(id);
    const file = await downloadGalleryArtworkFile(id, 'full');
    if (!file) throw new Error('[gallery] 사진 파일을 찾지 못했습니다.');

    const nextState = await openPhotoFile(filePath, file, () =>
      updateGalleryState(state => {
        const artwork = state.artworks.find(
          candidate => candidate.id === id && candidate.hallId === 'photo',
        );
        if (!artwork) throw new Error('[gallery] 사진을 찾지 못했습니다.');

        const { description, period, title, translations } = artwork;

        return {
          ...renamePhoto(state, placement, id, filePath),
          artworks: state.artworks.filter(candidate => candidate.id !== id),
          photos: [
            ...state.photos,
            { description, filePath, onHome: false, period, title, translations },
          ],
        };
      }),
    );

    try {
      await removeGalleryArtworkFiles([id]);
    } catch (error) {
      console.error('[gallery] 비공개 사진 파일을 지우지 못했습니다.', error);
    }

    return nextState;
  });

/**
 * 사진을 공개 저장소에 올린 뒤 설정을 저장합니다. 저장하지 못하면 공개한 파일을 거둡니다.
 */
const openPhotoFile = async (
  filePath: string,
  file: Blob,
  save: () => Promise<SavedGalleryState>,
): Promise<SavedGalleryState> => {
  // 지난 시도에서 거두지 못한 파일이 같은 이름으로 남아 있을 수 있어 덮어씁니다.
  await uploadPhotoFile(filePath, new Blob([file], { type: 'image/jpeg' }));

  try {
    return await save();
  } catch (error) {
    // 공개 저장소의 파일은 목록에 없어도 메인과 사진관에 보이므로, 거두지 못한 채 넘어가지 않습니다.
    if (!(await retry(() => deletePhotoFiles([filePath])))) {
      throw new GalleryRecoveryError(
        `공개 저장소에 ${filePath} 사진이 남았습니다. 사진 목록에서 지워주세요.`,
      );
    }
    throw error;
  }
};

/**
 * 실패하면 몇 번 더 해 봅니다. 끝내 실패하면 `false`입니다.
 */
const retry = async (task: () => Promise<unknown>, times = 3): Promise<boolean> => {
  for (let attempt = 0; attempt < times; attempt += 1) {
    try {
      await task();

      return true;
    } catch (error) {
      console.error('[gallery] 다시 시도합니다.', error);
    }
  }

  return false;
};
