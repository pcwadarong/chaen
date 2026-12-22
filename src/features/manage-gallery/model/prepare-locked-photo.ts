'use client';

import { requestArtworkUploads } from '@/features/manage-gallery/api/manage-gallery-actions';
import { uploadGalleryFile } from '@/features/manage-gallery/api/upload-gallery-file';
import { prepareArtworkFiles } from '@/features/manage-gallery/model/prepare-artwork-files';

/**
 * 공개 사진을 코드로만 보게 옮기기 전에, 작품과 같은 두 크기로 줄여 비공개 저장소에 올립니다.
 * Worker에서는 이미지를 줄일 수 없어 브라우저가 합니다. 올린 뒤 `lockPhoto`가 목록을 옮깁니다.
 *
 * @param filePath - 공개 사진 이름
 * @returns 새 작품 id와 큰 이미지의 크기
 */
export const prepareLockedPhoto = async (
  filePath: string,
): Promise<{ height: number; id: string; width: number }> => {
  const targets = await requestArtworkUploads(1);
  const target = targets.data?.[0];
  if (!target) throw new Error(targets.errorMessage ?? '옮길 자리를 만들지 못했어요');

  const response = await fetch(`/api/gallery/photo-source?path=${encodeURIComponent(filePath)}`);
  if (!response.ok) throw new Error('사진을 불러오지 못했어요');

  const { full, height, wall, width } = await prepareArtworkFiles(await response.blob());
  await uploadGalleryFile('artwork', target.wall.path, wall);
  await uploadGalleryFile('artwork', target.full.path, full);

  return { height, id: target.id, width };
};
