/* @vitest-environment node */

import {
  buildGalleryHallPath,
  buildGalleryReturnHref,
  findGalleryHallBySlug,
  GALLERY_SHOWN_HALL_IDS,
  isShownHall,
} from '@/entities/gallery/model/halls';

describe('gallery halls', () => {
  it.each(GALLERY_SHOWN_HALL_IDS)(
    '%s 관의 주소를 만들면, 그 주소로 같은 관을 찾아야 한다',
    hallId => {
      const slug = buildGalleryHallPath(hallId).split('/').at(-1) ?? '';

      expect(findGalleryHallBySlug(slug)).toBe(hallId);
    },
  );

  it.each(GALLERY_SHOWN_HALL_IDS)(
    '%s 관에서 로비로 돌아가는 주소에서, 나온 관을 찾아야 한다',
    hallId => {
      expect(findGalleryHallBySlug(buildGalleryReturnHref(hallId).query.from)).toBe(hallId);
    },
  );

  it('사무실 관은 여는 관이 아니고, 나머지 셋은 여는 관이어야 한다', () => {
    expect(isShownHall('portfolio')).toBe(false);
    expect(GALLERY_SHOWN_HALL_IDS.every(isShownHall)).toBe(true);
  });

  it('갤러리에서 뺀 사무실 관의 주소로는, 관을 찾지 않아야 한다', () => {
    expect(findGalleryHallBySlug('portfolio')).toBeNull();
  });

  it.each(['commission', 'photo', 'whimsical', 'unknown', ''])(
    '주소가 "%s"이면, 저장용 식별자나 예전 주소라도 관을 찾지 않아야 한다',
    slug => {
      expect(findGalleryHallBySlug(slug)).toBeNull();
    },
  );
});
