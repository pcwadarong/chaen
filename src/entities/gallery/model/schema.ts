import { z } from 'zod';

import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';

const galleryTranslationSchema = z.object({
  description: z.string().trim().max(2000),
  title: z.string().trim().max(120),
});

/**
 * 관리자가 입력하는 작품 설명입니다. 모두 비워둘 수 있고, 바깥 값은 한국어입니다.
 * `translations`는 나중에 추가되어, 이 값이 없는 기존 저장 파일도 읽습니다.
 */
export const galleryArtworkTextSchema = galleryTranslationSchema.extend({
  period: z.string().trim().max(100),
  translations: z
    .object({
      en: galleryTranslationSchema.optional(),
      fr: galleryTranslationSchema.optional(),
      ja: galleryTranslationSchema.optional(),
    })
    .default({}),
});

export const galleryArtworkSchema = galleryArtworkTextSchema.extend({
  contentType: z.enum(['image/jpeg', 'image/webp']),
  createdAt: z.string(),
  hallId: z.enum(GALLERY_HALL_IDS),
  height: z.number().int().positive(),
  id: z.uuid(),
  width: z.number().int().positive(),
});

/**
 * 공개 저장소에 있는 사진의 설명입니다. 배열의 순서가 보여주는 순서입니다.
 * 설명이 없는 사진도 있을 수 있으므로, 목록은 항상 저장소의 파일과 합쳐서 봅니다.
 */
export const galleryPhotoSchema = galleryArtworkTextSchema.extend({
  filePath: z.string().min(1).max(300),
  onHome: z.boolean(),
});

/**
 * `artworkIds`가 `null`이면 그 관의 모든 작품, 배열이면 적힌 작품만 볼 수 있습니다.
 * 누구나 보는 사진은 공개 저장소의 파일이라 작품 id가 없어, 파일 경로를 적습니다.
 */
const galleryGrantSchema = z.object({
  artworkIds: z.array(z.string().min(1).max(300)).nullable(),
  hallId: z.enum(GALLERY_HALL_IDS),
});

/** 코드에 따로 붙인 PDF입니다. 이름은 관리자에게만 보이고, 받는 사람에게는 정해진 파일명으로 내려갑니다. */
const ticketAttachmentSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(200),
});

/** 값이 `null`인 문서는 누구에게나 같은 기본 파일을 줍니다. */
const ticketDocumentsSchema = z.object({
  portfolio: ticketAttachmentSchema.nullable(),
  resume: ticketAttachmentSchema.nullable(),
});

/**
 * 관리자가 입력하는 코드 설정입니다. 만료일과 시간은 한국 기준이고, 시간이 없으면 그날 끝까지 유효합니다.
 * 시간은 나중에 추가되어, 이 값이 없는 기존 코드도 읽습니다.
 */
export const galleryTicketSettingsSchema = z.object({
  /** 이력서와 포트폴리오를 받을 수 있는지입니다. 나중에 추가되어, 이 값이 없는 기존 코드는 받을 수 없습니다. */
  documents: ticketDocumentsSchema.nullable().default(null),
  enabled: z.boolean(),
  expiresOn: z.iso.date('만료일을 다시 확인해주세요.').nullable(),
  expiresTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, '시간을 다시 확인해주세요.')
    .nullable()
    .default(null),
  /** 문서만 받는 코드는 비어 있습니다. */
  grants: z.array(galleryGrantSchema),
  label: z.string().trim().min(1, '코드 이름을 입력해주세요.').max(60),
});

/** 작품도 문서도 열지 않는 코드를 막을 때 보여주는 문구입니다. */
export const EMPTY_TICKET_MESSAGE = '볼 수 있는 관이나 받을 문서를 하나 이상 골라주세요.';

/**
 * 코드로 열리는 것이 하나라도 있는지 확인합니다.
 *
 * @param ticket 확인할 코드 설정입니다.
 * @returns 관이나 문서 중 하나라도 열면 true입니다.
 */
export const opensAnything = ({
  documents,
  grants,
}: Pick<GalleryTicketSettings, 'documents' | 'grants'>): boolean =>
  grants.length > 0 || documents !== null;

export const galleryNewTicketSchema = galleryTicketSettingsSchema.refine(
  opensAnything,
  EMPTY_TICKET_MESSAGE,
);

/**
 * 코드에서 바꾼 값만 받습니다. 기본값을 벗기지 않으면, 보내지 않은 시간과 문서가 `null`로 저장됩니다.
 */
export const galleryTicketPatchSchema = galleryTicketSettingsSchema.partial().extend({
  documents: galleryTicketSettingsSchema.shape.documents.unwrap().optional(),
  expiresTime: galleryTicketSettingsSchema.shape.expiresTime.unwrap().optional(),
});

const galleryTicketSchema = galleryTicketSettingsSchema.extend({
  code: z.string().min(10),
  id: z.uuid(),
  passSecret: z.string().min(32),
});

const galleryHallStateSchema = z.object({ enabled: z.boolean() });
/** `isPublic`이면 코드가 없어도 들어옵니다. 홈에 걸던 사진에서 시작해, 켜기 전까지는 닫혀 있습니다. */
const galleryPhotoHallStateSchema = galleryHallStateSchema.extend({ isPublic: z.boolean() });

/** 자리의 이름에 걸린 작품의 id를 적습니다. 누구나 보는 사진은 id 대신 파일 경로입니다. */
export const galleryPlacementSchema = z.record(
  z.string().min(1).max(40),
  z.string().min(1).max(300),
);

export const galleryStateSchema = z.object({
  artworks: z.array(galleryArtworkSchema),
  halls: z.object({
    commission: galleryHallStateSchema,
    illustration: galleryHallStateSchema,
    photo: galleryPhotoHallStateSchema.default({ enabled: false, isPublic: false }),
    portfolio: galleryHallStateSchema,
  }),
  /** 관마다 자리에 걸린 작품입니다. 자리를 정한 적이 없는 관은 없습니다. */
  placements: z
    .object({
      commission: galleryPlacementSchema.optional(),
      illustration: galleryPlacementSchema.optional(),
      photo: galleryPlacementSchema.optional(),
    })
    .default({}),
  /** 사진을 합치기 전에 저장된 파일에는 없는 값입니다. */
  photos: z.array(galleryPhotoSchema).default([]),
  tickets: z.array(galleryTicketSchema),
  version: z.literal(1),
});

export type GalleryArtworkText = z.infer<typeof galleryArtworkTextSchema>;
export type GalleryArtwork = z.infer<typeof galleryArtworkSchema>;
export type GalleryPhoto = z.infer<typeof galleryPhotoSchema>;
export type GalleryTicketSettings = z.infer<typeof galleryTicketSettingsSchema>;
export type TicketDocuments = z.infer<typeof ticketDocumentsSchema>;
export type TicketAttachment = z.infer<typeof ticketAttachmentSchema>;
export type GalleryTicket = z.infer<typeof galleryTicketSchema>;
export type GalleryPlacement = z.infer<typeof galleryPlacementSchema>;
export type GalleryState = z.infer<typeof galleryStateSchema>;
/** 저장할 때마다 커지는 번호가 붙은 설정입니다. 그사이 다른 화면이 저장했는지 비교합니다. */
export type SavedGalleryState = GalleryState & { revision: number };

/** 방문자 브라우저로 내려가도 되는 작품 정보입니다. */
export type GalleryRoomItem = Omit<GalleryArtworkText, 'translations'> & {
  aspect: number;
  fullSrc: string;
  id: string;
  /** 걸린 자리입니다. 벽에 걸지 않았거나 자리가 없는 관이면 `null`입니다. */
  slotId: string | null;
  thumbSrc: string;
  wallSrc: string;
};

/** 공개 주소가 없는 비공개 R2 버킷(`chaen-private`)의 `gallery/` 폴더를 가리키는 이름입니다. */
export const GALLERY_BUCKET = 'gallery-private';

/**
 * 작품 이미지 크기입니다. `thumb`은 멀리 걸린 그림, `wall`은 가까이 본 그림, `full`은 감상 화면에서 씁니다.
 * `thumb`은 옮겨 온 작품에만 있고, 없으면 `wall`을 대신 씁니다.
 */
export type GalleryImageSize = 'full' | 'thumb' | 'wall';

/**
 * 입장 권한을 다시 확인하는 작품 이미지 경로를 만듭니다.
 */
export const buildGalleryImageUrl = (artworkId: string, size: GalleryImageSize) =>
  `/api/gallery/images/${artworkId}?size=${size}`;

/** 한 번에 올릴 수 있는 작품 수입니다. 업로드 주소와 목록 추가를 요청 하나로 처리합니다. */
export const GALLERY_UPLOAD_LIMIT = 50;

/** 작품 하나의 업로드 자리입니다. 브라우저는 이 경로로 `/api/gallery/uploads`에 올립니다. */
export type GalleryUploadTarget = { id: string } & Record<
  Exclude<GalleryImageSize, 'thumb'>,
  { path: string }
>;
