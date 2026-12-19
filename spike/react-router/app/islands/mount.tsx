import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { IntlProvider } from 'use-intl';

import type { IslandName } from './types';

type IslandProps = Record<string, unknown>;

// 글에 실제로 들어 있는 컴포넌트만 받도록 하나씩 나눠 불러옵니다.
const loaders = {
  LinkEmbedCard: () =>
    import('@/shared/ui/markdown/link-embed-card').then(module => module.LinkEmbedCard),
  MarkdownGallery: () =>
    import('@/shared/ui/markdown/markdown-gallery').then(module => module.MarkdownGallery),
  MarkdownImage: () =>
    import('@/shared/ui/markdown/markdown-image').then(module => module.MarkdownImage),
  MarkdownMermaid: () =>
    import('@/shared/ui/markdown/markdown-mermaid').then(module => module.MarkdownMermaid),
  MarkdownSpoilerButton: () =>
    import('@/shared/ui/markdown/markdown-spoiler-button').then(
      module => module.MarkdownSpoilerButton,
    ),
} as unknown as Record<IslandName, () => Promise<ComponentType<IslandProps>>>;

const readProps = (element: HTMLElement, name: IslandName, images: unknown): IslandProps => {
  const props = JSON.parse(element.dataset.props ?? '{}') as IslandProps;
  if (name === 'MarkdownImage') return { ...props, viewerItems: images };
  if (name !== 'MarkdownSpoilerButton') return props;

  const html = element.querySelector('[data-island-children]')?.innerHTML ?? '';

  return {
    ...props,
    children: (
      <span
        dangerouslySetInnerHTML={{ __html: html }}
        data-island-children
        style={{ display: 'contents' }}
      />
    ),
  };
};

/**
 * 서버가 만든 본문 HTML에서 표시된 컴포넌트만 React에 연결합니다.
 *
 * @param container 본문 HTML이 들어 있는 요소입니다.
 * @param context 본문 밖과 같은 언어, 문구, 조회 캐시입니다.
 * @returns 연결을 해제하는 함수입니다.
 */
export const mountIslands = (
  container: HTMLElement,
  { locale, messages, queryClient }: { locale: string; messages: object; queryClient: QueryClient },
) => {
  const roots: Root[] = [];
  let isActive = true;
  const images = JSON.parse(
    container.querySelector('script[data-island-images]')?.textContent ?? '[]',
  ) as unknown;

  container.querySelectorAll<HTMLElement>('[data-island]').forEach((element, index) => {
    const name = element.dataset.island as IslandName;

    loaders[name]().then(
      Component => {
        if (!isActive) return;
        roots.push(
          hydrateRoot(
            element,
            <QueryClientProvider client={queryClient}>
              <IntlProvider locale={locale} messages={messages as never} timeZone="Asia/Seoul">
                <Component {...readProps(element, name, images)} />
              </IntlProvider>
            </QueryClientProvider>,
            // 연결마다 따로 만드는 id가 겹치면 두 번째 mermaid가 첫 번째 그림을 덮습니다.
            { identifierPrefix: `body-${index}-` },
          ),
        );
      },
      error => console.error(`[article-body] ${name}을 불러오지 못했습니다.`, error),
    );
  });

  return () => {
    isActive = false;
    // React가 화면을 그리는 중에는 다른 연결을 바로 해제할 수 없습니다.
    setTimeout(() => roots.forEach(root => root.unmount()));
  };
};
