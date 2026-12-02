/** 공개 사진을 쓰는 크기입니다. `next.config`의 이미지 폭 중에서 골라야 합니다. */
const PHOTO_WIDTHS = { full: 1920, thumb: 640, wall: 1080 } as const;

/**
 * 공개 사진은 이미지 최적화 경로로 작게 받습니다.
 */
export const buildPhotoImageUrl = (publicUrl: string, size: keyof typeof PHOTO_WIDTHS) =>
  `/_next/image?url=${encodeURIComponent(publicUrl)}&w=${PHOTO_WIDTHS[size]}&q=75`;
