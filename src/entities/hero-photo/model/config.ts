import { STORAGE_BUCKET } from '@/shared/lib/storage/storage-path';

/**
 * 사진이 놓이는 폴더 이름입니다. 공개 R2 버킷(`chaen-public`)의 `photo/`라 누구나 열 수 있습니다.
 */
export const PHOTO_STORAGE_BUCKET = STORAGE_BUCKET.photo;
