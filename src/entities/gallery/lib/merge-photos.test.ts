/* @vitest-environment node */

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { mergePhotos } from '@/entities/gallery/lib/merge-photos';
import { galleryStateSchema } from '@/entities/gallery/model/schema';

const files = ['a.jpg', 'b.jpg', 'c.jpg'].map(filePath => ({
  filePath,
  publicUrl: `/${filePath}`,
}));
const photo = (filePath: string, onHome = true) => ({
  description: '',
  filePath,
  onHome,
  period: '',
  title: filePath,
  translations: {},
});

describe('mergePhotos', () => {
  it('설명이 하나도 없으면, 모든 사진이 원래 순서로 메인에 걸려 있어야 한다', () => {
    const merged = mergePhotos(files, []);

    expect(merged.map(({ filePath }) => filePath)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(merged.every(({ onHome }) => onHome)).toBe(true);
  });

  it('순서와 메인 여부를 정해두면, 그대로 따르고 새 사진은 뒤에 붙어야 한다', () => {
    const merged = mergePhotos(files, [photo('c.jpg'), photo('a.jpg', false)]);

    expect(merged.map(({ filePath, onHome }) => [filePath, onHome])).toEqual([
      ['c.jpg', true],
      ['a.jpg', false],
      ['b.jpg', true],
    ]);
  });

  it('저장소에서 파일이 지워졌으면, 설명이 남아 있어도 보이지 않아야 한다', () => {
    expect(mergePhotos([files[0]], [photo('b.jpg'), photo('a.jpg')])).toHaveLength(1);
  });

  it('사진을 합치기 전에 저장된 설정이면, 사진 설명이 없는 것으로 읽어야 한다', () => {
    const { photos: _photos, ...saved } = createEmptyGalleryState();

    expect(galleryStateSchema.parse(saved).photos).toEqual([]);
  });
});
