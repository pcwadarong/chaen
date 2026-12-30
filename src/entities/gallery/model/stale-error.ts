/** 다른 화면이 먼저 저장해 저장하지 않았을 때의 오류 코드입니다. */
export const GALLERY_STALE_CODE = 'GALLERY_STALE';

/**
 * 화면이 마지막으로 받은 뒤 설정이 바뀌어 저장하지 않았다는 오류입니다.
 */
export class GalleryStaleError extends Error {}
