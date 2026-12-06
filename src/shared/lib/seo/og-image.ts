import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import { normalizeImageUrl } from '@/shared/lib/url/normalize-image-url';

/**
 * 썸네일이 없는 페이지가 공유될 때 쓰는 기본 OG 이미지 경로입니다.
 */
export const OG_IMAGE_PLACEHOLDER_URL = '/thumbnail.png';

/**
 * 페이지 공통 placeholder OG 이미지 URL을 반환합니다.
 */
export const buildDefaultOgImageUrl = (): string => buildAbsoluteSiteUrl(OG_IMAGE_PLACEHOLDER_URL);

/**
 * 주소가 http(s)로 시작하는 이미지 URL인지 확인합니다.
 *
 * @param url 절대 URL 문자열
 * @returns 크롤러가 받아 갈 수 있는 프로토콜이면 true
 */
const isHttpUrl = (url: string): boolean => {
  const { protocol } = new URL(url);

  return protocol === 'http:' || protocol === 'https:';
};

/**
 * 글·프로젝트 썸네일을 OG 이미지 절대 URL로 바꿉니다.
 *
 * 크롤러는 상대 경로를 읽지 못하므로 `/`로 시작하면 사이트 주소를 붙이고,
 * 썸네일이 없거나 http(s) 이미지 URL로 읽히지 않으면 기본 이미지를 돌려줍니다.
 * generateMetadata에서 던지면 페이지 전체가 실패하므로 파싱 오류도 기본 이미지로 막습니다.
 *
 * @param thumbnailUrl 콘텐츠에 저장된 썸네일 주소
 * @returns OG `images`에 넣을 절대 URL
 */
export const buildContentOgImageUrl = (thumbnailUrl: string | null | undefined): string => {
  const trimmed = thumbnailUrl?.trim();
  if (!trimmed) return buildDefaultOgImageUrl();

  try {
    const resolved = trimmed.startsWith('/')
      ? buildAbsoluteSiteUrl(trimmed)
      : normalizeImageUrl(trimmed);

    return resolved && isHttpUrl(resolved) ? resolved : buildDefaultOgImageUrl();
  } catch {
    return buildDefaultOgImageUrl();
  }
};
