import type { QueryClient } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';

import { createCachedFetchLinkPreviewMeta } from '@/features/edit-markdown-adapter';

import type { IslandName } from './types';

type IslandProps = Record<string, unknown>;

/** 본문에 표시가 하나라도 있을 때만 부품이 든 파일을 받습니다. */
const loadIslands = () =>
  import('chaeditor/renderer-client') as unknown as Promise<
    Record<IslandName, ComponentType<IslandProps>>
  >;

const readSpoilerChildren = (element: HTMLElement) => (
  <span
    dangerouslySetInnerHTML={{
      __html: element.querySelector('[data-island-children]')?.innerHTML ?? '',
    }}
    data-island-children
    style={{ display: 'contents' }}
  />
);

/**
 * 서버가 만든 본문 HTML에서 표시된 컴포넌트만 React에 연결합니다.
 *
 * @param container 본문 HTML이 들어 있는 요소입니다.
 * @param context 본문 밖과 같은 문구와 조회 캐시입니다.
 * @returns 연결을 해제하는 함수입니다.
 */
export const mountIslands = (
  container: HTMLElement,
  { messages, queryClient }: { messages: { ImageViewer?: object }; queryClient: QueryClient },
) => {
  const roots: Root[] = [];
  let isActive = true;
  const imageViewerLabels = messages.ImageViewer;
  const viewerItems = JSON.parse(
    container.querySelector('script[data-island-images]')?.textContent ?? '[]',
  ) as unknown;
  /** HTML에 적지 않은 값입니다. 이미지와 갤러리는 서버가 쓴 값과 같아야 합니다. */
  const readExtraProps: Record<IslandName, (element: HTMLElement) => IslandProps> = {
    // 없으면 에러 없이 카드가 일반 링크로 나옵니다.
    LinkEmbedCard: () => ({ fetchLinkPreviewMeta }),
    MarkdownGallery: () => ({ imageViewerLabels }),
    MarkdownImage: () => ({ imageViewerLabels, viewerItems }),
    MarkdownMermaid: () => ({}),
    MarkdownSpoilerButton: element => ({ children: readSpoilerChildren(element) }),
  };
  const fetchLinkPreviewMeta = createCachedFetchLinkPreviewMeta(queryClient);

  loadIslands().then(
    islands => {
      if (!isActive) return;

      container.querySelectorAll<HTMLElement>('[data-island]').forEach((element, index) => {
        const name = element.dataset.island as IslandName;
        const Component = islands[name];
        const props = JSON.parse(element.dataset.props ?? '{}') as IslandProps;

        roots.push(
          hydrateRoot(
            element,
            <Component {...props} {...readExtraProps[name](element)} />,
            // 연결마다 따로 만드는 id가 겹치면 두 번째 mermaid가 첫 번째 그림을 덮습니다.
            { identifierPrefix: `body-${index}-` },
          ),
        );
      });
    },
    error => console.error('[article-body] 본문 속 기능을 불러오지 못했습니다.', error),
  );

  return () => {
    isActive = false;
    // React가 화면을 그리는 중에는 다른 연결을 바로 해제할 수 없습니다.
    setTimeout(() => roots.forEach(root => root.unmount()));
  };
};
