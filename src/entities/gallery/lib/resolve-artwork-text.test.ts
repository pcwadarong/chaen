/* @vitest-environment node */

import { resolveArtworkText } from '@/entities/gallery/lib/resolve-artwork-text';
import { galleryArtworkSchema } from '@/entities/gallery/model/schema';

const artwork = {
  description: '달이 밝던 밤',
  title: '달밤',
  translations: { en: { description: '', title: 'Moonlit Night' } },
};

describe('resolveArtworkText', () => {
  it('번역이 있으면, 방문자 언어의 이름을 골라야 한다', () => {
    expect(resolveArtworkText(artwork, 'en').title).toBe('Moonlit Night');
  });

  it('번역의 일부만 비어 있으면, 그 항목만 한국어로 채워야 한다', () => {
    expect(resolveArtworkText(artwork, 'en').description).toBe('달이 밝던 밤');
  });

  it.each(['ko', 'ja', 'unknown'])('%s 번역이 없으면, 한국어를 골라야 한다', locale => {
    expect(resolveArtworkText(artwork, locale).title).toBe('달밤');
  });
});

describe('galleryArtworkSchema', () => {
  const saved = {
    contentType: 'image/webp',
    createdAt: '',
    description: '',
    hallId: 'illustration',
    height: 1,
    id: '11111111-1111-4111-8111-111111111111',
    period: '',
    title: '',
    width: 1,
  };

  it('번역 필드가 생기기 전에 저장된 작품이면, 지운 항목을 빼고 읽어야 한다', () => {
    expect(
      galleryArtworkSchema.parse({ ...saved, category: '커미션', client: 'A', medium: '펜' }),
    ).toEqual({ ...saved, translations: {} });
  });

  it('이름, 기간, 설명이 모두 비어 있어도, 저장할 수 있어야 한다', () => {
    expect(galleryArtworkSchema.safeParse(saved).success).toBe(true);
  });
});
