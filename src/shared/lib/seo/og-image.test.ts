import {
  buildContentOgImageUrl,
  buildDefaultOgImageUrl,
  OG_IMAGE_PLACEHOLDER_URL,
} from '@/shared/lib/seo/og-image';

describe('og-image helpers', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('placeholder 이미지 URL을 노출한다', () => {
    expect(OG_IMAGE_PLACEHOLDER_URL).toBe('/thumbnail.png');
    expect(buildDefaultOgImageUrl()).toBe('https://chaen.dev/thumbnail.png');
  });

  it('썸네일이 절대 URL이면 그대로 쓴다', () => {
    expect(buildContentOgImageUrl('https://cdn.example.com/thumb.webp')).toBe(
      'https://cdn.example.com/thumb.webp',
    );
  });

  it('썸네일이 사이트 상대 경로면 사이트 주소를 붙인다', () => {
    expect(buildContentOgImageUrl('/images/thumb.png')).toBe('https://chaen.dev/images/thumb.png');
  });

  it('썸네일이 없거나 URL로 읽히지 않으면 기본 이미지를 쓴다', () => {
    expect(buildContentOgImageUrl(null)).toBe('https://chaen.dev/thumbnail.png');
    expect(buildContentOgImageUrl('   ')).toBe('https://chaen.dev/thumbnail.png');
    expect(buildContentOgImageUrl('not a url')).toBe('https://chaen.dev/thumbnail.png');
  });

  it('사이트 주소를 붙일 수 없는 // 경로는 기본 이미지를 쓴다', () => {
    expect(buildContentOgImageUrl('//')).toBe('https://chaen.dev/thumbnail.png');
    expect(buildContentOgImageUrl('//[invalid/x.png')).toBe('https://chaen.dev/thumbnail.png');
  });

  it('http(s)가 아닌 주소는 기본 이미지를 쓴다', () => {
    expect(buildContentOgImageUrl('javascript:alert(1)')).toBe('https://chaen.dev/thumbnail.png');
    expect(buildContentOgImageUrl('data:image/png;base64,AA')).toBe(
      'https://chaen.dev/thumbnail.png',
    );
  });
});
