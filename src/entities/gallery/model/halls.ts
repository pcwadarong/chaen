/** 갤러리 관 식별자 목록입니다. 코드와 작품에 저장되므로 값을 바꾸면 안 됩니다. */
export const GALLERY_HALL_IDS = ['photo', 'illustration', 'commission', 'portfolio'] as const;

export type GalleryHallId = (typeof GALLERY_HALL_IDS)[number];

/**
 * 지금 갤러리에 여는 관입니다. 사무실(`portfolio`)은 마을의 사무실 건물로 옮겨 갈 예정이라 갤러리에서 뺐습니다.
 * 저장된 코드와 작품에는 남아 있어 식별자 목록에서는 지우지 않습니다.
 */
export const GALLERY_SHOWN_HALL_IDS = [
  'photo',
  'illustration',
  'commission',
] as const satisfies readonly GalleryHallId[];

export type ShownHallId = (typeof GALLERY_SHOWN_HALL_IDS)[number];

/**
 * 지금 갤러리에 여는 관인지 확인합니다. 뺀 관의 허용이 남은 코드를 걸러낼 때 씁니다.
 */
export const isShownHall = (hallId: GalleryHallId): boolean =>
  (GALLERY_SHOWN_HALL_IDS as readonly GalleryHallId[]).includes(hallId);

/**
 * 주소에 쓰는 이름입니다. 저장된 코드와 작품은 식별자로 연결되어, 주소만 따로 바꿀 수 있습니다.
 */
const GALLERY_HALL_SLUGS: Record<GalleryHallId, string> = {
  commission: 'commercial',
  illustration: 'illustration',
  photo: 'photography',
  portfolio: 'portfolio',
};

/** 이름을 바꾸기 전의 주소입니다. 이미 공유된 링크가 남아 있어 지우지 않습니다. */
const RENAMED_HALL_SLUGS: Readonly<Record<string, GalleryHallId>> = {
  commission: 'commission',
  whimsical: 'illustration',
};

/**
 * 관 페이지의 locale 없는 경로를 만듭니다.
 */
export const buildGalleryHallPath = (hallId: GalleryHallId) =>
  `/gallery/${GALLERY_HALL_SLUGS[hallId]}`;

/**
 * 로비로 돌아가는 주소입니다. 나온 관을 적어, 로비가 그 관의 문 앞에 세웁니다.
 */
export const buildGalleryReturnHref = (hallId: GalleryHallId) => ({
  pathname: '/gallery' as const,
  query: { from: GALLERY_HALL_SLUGS[hallId] },
});

/**
 * 주소의 이름으로 관을 찾습니다.
 */
export const findGalleryHallBySlug = (slug: string): ShownHallId | null =>
  GALLERY_SHOWN_HALL_IDS.find(hallId => GALLERY_HALL_SLUGS[hallId] === slug) ?? null;

/**
 * 이름을 바꾸기 전 주소로 들어왔을 때 옮겨 갈 관을 찾습니다.
 *
 * @param slug 주소에 적힌 관 이름입니다.
 * @returns 예전 이름이 아니면 `null`입니다.
 */
export const findRenamedGalleryHall = (slug: string): GalleryHallId | null =>
  Object.hasOwn(RENAMED_HALL_SLUGS, slug) ? RENAMED_HALL_SLUGS[slug] : null;
