import { PUBLIC_FILES_BASE_URL } from '@/shared/lib/storage/public-file-url';

/** 공개 사진을 쓰는 크기입니다. 크기마다 Cloudflare 무료 변환 횟수(한 달 5,000개)를 하나씩 씁니다. */
const PHOTO_WIDTHS = { full: 1920, thumb: 640, wall: 1080 } as const;

/**
 * 로컬 시험 앱은 Cloudflare 앞단이 없어 `/cdn-cgi/image`가 없습니다. 원본 주소를 그대로 씁니다.
 */
const canResize = PUBLIC_FILES_BASE_URL.startsWith('https://');

/**
 * 공개 사진을 Cloudflare 이미지 변환으로 작게 받는 주소입니다.
 * 변환이 실패하면(무료 한도를 넘기면 9422) `onerror=redirect`로 원본을 받습니다.
 *
 * @param publicUrl - `files.chaen.work`의 사진 주소. 같은 영역이라 따로 허용하지 않아도 됩니다
 * @param size - 쓰는 자리
 * @returns 줄인 사진 주소. 로컬은 원본 주소
 */
export const buildPhotoImageUrl = (publicUrl: string, size: keyof typeof PHOTO_WIDTHS) =>
  canResize
    ? `/cdn-cgi/image/width=${PHOTO_WIDTHS[size]},quality=75,format=auto,onerror=redirect/${publicUrl}`
    : publicUrl;
