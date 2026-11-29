'use server';

import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import {
  removeGalleryArtworkFiles,
  updateGalleryState,
} from '@/entities/gallery/api/gallery-store';
import { createGallerySecret, createTicketCode } from '@/entities/gallery/lib/gallery-secret';
import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';
import {
  galleryArtworkTextSchema,
  type GalleryState,
  type GalleryTicket,
  galleryTicketSettingsSchema,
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
const updateArtworkSchema = z.object({ id: z.uuid(), text: galleryArtworkTextSchema });

type GalleryActionResult = Promise<ActionResult<GalleryState>>;

/**
 * 관리자 확인, 입력 검증, 실패 메시지를 공통으로 처리합니다.
 */
const runGalleryAction = async <T>(
  schema: z.ZodType<T>,
  input: unknown,
  action: (data: T) => Promise<GalleryState>,
): GalleryActionResult => {
  try {
    await requireAdmin({ onUnauthorized: 'throw' });

    const validation = validateActionInput(schema, input);
    if (!validation.ok) return createActionFailure(validation.errorMessage);

    const { tickets, ...state } = await action(validation.data);

    return createActionSuccess({
      ...state,
      tickets: tickets.map(ticket => ({ ...ticket, passSecret: '' })),
    });
  } catch (error) {
    if (error instanceof AdminAuthorizationError) {
      return createActionFailure('관리자만 변경할 수 있습니다.');
    }

    console.error('[gallery] 관리자 변경 실패', error);
    return createActionFailure('저장하지 못했습니다. 잠시 후 다시 시도해주세요.');
  }
};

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

/** 작품 이름과 설명을 바꿉니다. */
export const updateArtwork = async (input: unknown): GalleryActionResult =>
  runGalleryAction(updateArtworkSchema, input, ({ id, text }) =>
    updateGalleryState(state => ({
      ...state,
      artworks: state.artworks.map(artwork =>
        artwork.id === id ? { ...artwork, ...text } : artwork,
      ),
    })),
  );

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
