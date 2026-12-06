import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import {
  ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME,
  ARTICLES_LIST_QUERY_KEYS,
} from './src/entities/article/model/list-route';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const supabaseHostname = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : null;
const svgrLoader = {
  loader: '@svgr/webpack',
  options: {
    svgoConfig: {
      plugins: [
        {
          name: 'preset-default',
          params: {
            overrides: {
              removeViewBox: false,
            },
          },
        },
      ],
    },
  },
};

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    useCache: true,
  },
  // `public/` 파일은 Next가 콘텐츠 해싱을 하지 않으므로, immutable 캐싱의 전제는
  // 파일명 버전 접미사(`.v2` 등, `src/entities/scene/model/preloadGLB.ts` 참고)다.
  // 에셋 내용이 바뀌면 반드시 파일명 버전을 올려야 한다.
  async headers() {
    const immutable = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

    return [
      { source: '/models/:path*', headers: immutable },
      { source: '/textures/:path*', headers: immutable },
      { source: '/decoders/:path*', headers: immutable },
      { source: '/fonts/:path*', headers: immutable },
    ];
  },
  // 검색 조건 없는 글 목록은 미리 만든 첫 페이지가 응답합니다. 목록 주소는 검색 조건을 읽어
  // 매번 서버에서 그려지고, 서버가 쉬다 깨어나면 첫 클릭이 수 초 걸립니다.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/:locale(ko|en|ja|fr)/articles',
          missing: ARTICLES_LIST_QUERY_KEYS.map(key => ({ type: 'query' as const, key })),
          destination: `/:locale${ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME}`,
        },
      ],
    };
  },
  // 이름을 바꾸기 전의 갤러리 주소로 들어온 방문자를 새 주소로 보냅니다.
  async redirects() {
    return [
      {
        source: '/:locale(ko|en|ja|fr)/gallery/whimsical',
        destination: '/:locale/gallery/illustration',
        permanent: false,
      },
      {
        source: '/:locale(ko|en|ja|fr)/gallery/commission',
        destination: '/:locale/gallery/commercial',
        permanent: false,
      },
      // 내부 주소로 바로 들어오면 같은 목록이 두 주소로 보이지 않게 공개 주소로 보냅니다.
      {
        source: `/:locale(ko|en|ja|fr)${ARTICLES_FIRST_PAGE_INTERNAL_PATHNAME}`,
        destination: '/:locale/articles',
        permanent: false,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'velog.velcdn.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      ...(supabaseHostname
        ? [
            {
              protocol: 'https' as const,
              hostname: supabaseHostname,
              pathname: '/storage/v1/object/public/**',
            },
            {
              protocol: 'https' as const,
              hostname: supabaseHostname,
              pathname: '/storage/v1/object/sign/**',
            },
          ]
        : []),
    ],
  },
  // Webpack (배포)
  webpack(config) {
    const fileLoaderRule = config.module.rules.find((rule: any) => rule.test?.test?.('.svg'));

    config.module.rules.push(
      {
        ...fileLoaderRule,
        test: /\.svg$/i,
        resourceQuery: /url/, // *.svg?url
      },
      {
        test: /\.svg$/i,
        issuer: fileLoaderRule.issuer,
        resourceQuery: { not: [...(fileLoaderRule.resourceQuery?.not ?? []), /url/] },
        use: [svgrLoader],
      },
    );

    fileLoaderRule.exclude = /\.svg$/i;
    return config;
  },
  // Turbopack (개발)
  turbopack: {
    rules: {
      '*.svg': {
        loaders: [svgrLoader],
        as: '*.js',
      },
    },
  },
};

export default withNextIntl(nextConfig);
