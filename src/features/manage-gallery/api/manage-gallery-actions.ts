'use server';

import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import {
  createArtworkUploadTargets,
  removeGalleryArtworkFiles,
  updateGalleryState,
} from '@/entities/gallery/api/gallery-store';
import { createGallerySecret, createTicketCode } from '@/entities/gallery/lib/gallery-secret';
import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';
import {
  GALLERY_UPLOAD_LIMIT,
  galleryArtworkTextSchema,
  type GalleryState,
  type GalleryTicket,
  galleryTicketSettingsSchema,
  type GalleryUploadTarget,
} from '@/entities/gallery/model/schema';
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
 * 작품을 전시 목록에서 먼저 빼고 이미지 파일을 지웁니다.
 * 코드의 범위가 빈 배열이 되어도 `null`로 바꾸지 않습니다. `null`은 관 전체를 뜻합니다.
 */
export const deleteArtwork = async (input: unknown): GalleryActionResult =>
  runGalleryAction(idSchema, input, async ({ id }) => {
    const nextState = await updateGalleryState(state => ({
      ...state,
      artworks: state.artworks.filter(artwork => artwork.id !== id),
      tickets: state.tickets.map(ticket => ({
        ...ticket,
        grants: ticket.grants.map(grant => ({
          ...grant,
          artworkIds: grant.artworkIds?.filter(artworkId => artworkId !== id) ?? null,
        })),
      })),
    }));

    await removeGalleryArtworkFiles(id);

    return nextState;
  });
