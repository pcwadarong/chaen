import type { GalleryPhoto } from '@/entities/gallery/model/schema';

/**
 * 저장소의 사진 파일에 설명과 순서를 합칩니다.
 *
 * 설명이 없는 사진은 뒤에 붙이고 메인에 건 것으로 봅니다. 사진을 합치기 전에는 모든 사진이
 * 메인에 걸려 있었고, 설정을 읽지 못해도 메인이 비지 않아야 하기 때문입니다.
 */
export const mergePhotos = <T extends { filePath: string }>(
  files: readonly T[],
  photos: readonly GalleryPhoto[],
): (GalleryPhoto & T)[] => {
  const photoByPath = new Map(photos.map(photo => [photo.filePath, photo]));
  const fileByPath = new Map(files.map(file => [file.filePath, file]));

  return [
    ...photos.flatMap(photo => {
      const file = fileByPath.get(photo.filePath);

      return file ? [{ ...file, ...photo }] : [];
    }),
    ...files
      .filter(({ filePath }) => !photoByPath.has(filePath))
      .map(file => ({
        ...file,
        description: '',
        onHome: true,
        period: '',
        title: '',
        translations: {},
      })),
  ];
};
