import { vi } from 'vitest';

import { getHomeMetadata } from '@/views/home/model/get-home-metadata';

vi.mock('@/i18n/get-translations', () => ({
  getTranslations: vi.fn(async () => (key: string) => {
    if (key === 'eyebrow') return '홈';
    if (key === 'description') return '홈 설명';

    return key;
  }),
}));

describe('getHomeMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it("locale이 'ko'일 때, 홈 메타데이터는 placeholder OG 이미지와 alternates를 포함해야 한다", async () => {
    await expect(getHomeMetadata({ locale: 'ko' })).resolves.toMatchObject({
      alternates: {
        canonical: 'https://chaen.dev/ko',
        languages: {
          'x-default': 'https://chaen.dev/ko',
          en: 'https://chaen.dev/en',
          fr: 'https://chaen.dev/fr',
          ja: 'https://chaen.dev/ja',
          ko: 'https://chaen.dev/ko',
        },
      },
      description: '홈 설명',
      openGraph: {
        images: ['https://chaen.dev/thumbnail.png'],
        url: 'https://chaen.dev/ko',
      },
      title: '홈',
      twitter: {
        images: ['https://chaen.dev/thumbnail.png'],
      },
    });
  });
});
