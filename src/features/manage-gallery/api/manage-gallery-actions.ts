'use server';

import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import {
  createArtworkUploadTargets,
  removeGalleryArtworkFiles,
  updateGalleryState,
} from '@/entities/gallery/api/gallery-store';
import { createGallerySecret, createTicketCode } from '@/entities/gallery/lib/gallery-secret';
import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  GALLERY_UPLOAD_LIMIT,
  galleryArtworkTextSchema,
  galleryPhotoSchema,
  type GalleryState,
  type GalleryTicket,
  galleryTicketSettingsSchema,
  type GalleryUploadTarget,
} from '@/entities/gallery/model/schema';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import {
  createPhotoUploadTargets,
  deletePhotoFiles,
} from '@/entities/hero-photo/api/manage-photo-files';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import {
  type ActionResult,
  createActionFailure,
  createActionSuccess,
} from '@/shared/lib/action/action-result';
import { validateActionInput } from '@/shared/lib/action/validate-action-input';
import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';

const idSchema = z.object({ id: z.uuid() });
const hallSchema = z.object({ enabled: z.boolean(), hallId: z.enum(GALLERY_HALL_IDS) });
const updateTicketSchema = z.object({ id: z.uuid(), settings: galleryTicketSettingsSchema });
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

const MAX_PHOTOS = 1000;
const photoPathsSchema = z.object({ filePaths: z.array(z.string().min(1)).min(1) });

type GalleryActionResult = Promise<ActionResult<GalleryState>>;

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

    console.error('[gallery] 관리자 변경 실패', error);
    return createActionFailure('저장하지 못했습니다. 잠시 후 다시 시도해주세요.');
  }
};

/**
 * 상태를 바꾸고, 입장권 서명 키를 뺀 새 상태를 돌려줍니다.
 */
const runGalleryAction = <T>(
  schema: z.ZodType<T>,
  input: unknown,
  action: (data: T) => Promise<GalleryState>,
): GalleryActionResult =>
  runAdminAction(schema, input, async data => {
    const { tickets, ...state } = await action(data);

    return { ...state, tickets: tickets.map(ticket => ({ ...ticket, passSecret: '' })) };
  });

/**
 * 코드 하나만 바꾼 새 상태를 저장합니다.
 */
const patchTicket = (id: string, patch: Partial<GalleryTicket>): Promise<GalleryState> =>
  updateGalleryState(state => ({
    ...state,
    tickets: state.tickets.map(ticket => (ticket.id === id ? { ...ticket, ...patch } : ticket)),
  }));

/** 관 전체를 켜거나 끕니다. 끄면 코드가 있는 방문자도 바로 볼 수 없습니다. */
export const setHallEnabled = async (input: unknown): GalleryActionResult =>
  runGalleryAction(hallSchema, input, ({ enabled, hallId }) =>
    updateGalleryState(state => ({ ...state, halls: { ...state.halls, [hallId]: { enabled } } })),
  );

/** 볼 수 있는 범위와 만료일을 가진 새 코드를 만듭니다. */
export const createTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(galleryTicketSettingsSchema, input, settings =>
    updateGalleryState(state => ({
      ...state,
      tickets: [
        {
          ...settings,
          code: createTicketCode(),
          id: randomUUID(),
          passSecret: createGallerySecret(),
        },
        ...state.tickets,
      ],
    })),
  );

/** 코드의 이름, 범위, 만료일, 사용 여부를 바꿉니다. 이미 들어온 방문자에게도 바로 적용됩니다. */
export const updateTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(updateTicketSchema, input, ({ id, settings }) => patchTicket(id, settings));

/** 코드를 새로 만들고, 이전 코드로 들어온 방문자를 모두 내보냅니다. */
export const reissueTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(idSchema, input, ({ id }) =>
    patchTicket(id, { code: createTicketCode(), passSecret: createGallerySecret() }),
  );

/** 코드를 지웁니다. 이 코드로 들어온 방문자도 바로 볼 수 없습니다. */
export const deleteTicket = async (input: unknown): GalleryActionResult =>
  runGalleryAction(idSchema, input, ({ id }) =>
    updateGalleryState(state => ({
      ...state,
      tickets: state.tickets.filter(ticket => ticket.id !== id),
    })),
  );

/** 작품을 저장소에 바로 올릴 주소를 만듭니다. */
export const requestArtworkUploads = async (
  count: unknown,
): Promise<ActionResult<GalleryUploadTarget[]>> =>
  runAdminAction(uploadCountSchema, count, createArtworkUploadTargets);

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
 * 사진의 설명, 순서, 메인 여부를 통째로 저장합니다. 순서가 배열에 담겨 있어 나눠 저장하지 않습니다.
 * 다른 화면에서 그사이 저장한 사진은 요청에 없으므로 뒤에 그대로 둡니다.
 */
export const savePhotos = async (input: unknown): GalleryActionResult =>
  runGalleryAction(z.array(galleryPhotoSchema).max(MAX_PHOTOS), input, photos =>
    updateGalleryState(state => {
      const filePaths = new Set(photos.map(({ filePath }) => filePath));

      return {
        ...state,
        photos: [...photos, ...state.photos.filter(({ filePath }) => !filePaths.has(filePath))],
      };
    }),
  );

/** 사진을 공개 저장소에 바로 올릴 주소를 만듭니다. */
export const requestPhotoUploads = async (
  count: unknown,
): Promise<ActionResult<GalleryUploadTarget[]>> =>
  runAdminAction(uploadCountSchema, count, async validCount =>
    (await createPhotoUploadTargets(validCount)).map(slot => ({
      full: slot,
      id: slot.path,
      wall: slot,
    })),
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
    }));
  });
