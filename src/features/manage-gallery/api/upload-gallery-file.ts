/** 비공개 작품 이미지인지, 누구나 보는 사진인지입니다. 서버가 놓을 버킷을 이걸로 고릅니다. */
export type GalleryUploadKind = 'artwork' | 'photo';

/**
 * 줄인 이미지 하나를 Worker를 거쳐 R2에 올립니다.
 *
 * @param kind - 작품 이미지(비공개)인지 사진(공개)인지
 * @param path - 서버가 내준 경로
 * @param blob - JPEG 이미지
 */
export const uploadGalleryFile = async (kind: GalleryUploadKind, path: string, blob: Blob) => {
  const body = new FormData();
  body.set('kind', kind);
  body.set('path', path);
  body.set('file', blob, 'image.jpg');

  const response = await fetch('/api/gallery/uploads', { body, method: 'POST' });
  if (!response.ok) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(error ?? `이미지를 올리지 못했어요 (${response.status})`);
  }
};
