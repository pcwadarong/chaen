import type {
  MarkdownRendererHostAdapters,
  PartialRichMarkdownRendererRegistry,
} from 'chaeditor/renderer';
import {
  LinkEmbedCard,
  MarkdownGallery,
  MarkdownImage,
  MarkdownMermaid,
  MarkdownSpoilerButton,
} from 'chaeditor/renderer-client';
import type { ReactNode } from 'react';

import type { IslandName } from './types';

/**
 * 본문 속 컴포넌트를 그대로 그리고, 브라우저가 다시 연결할 수 있게 이름과 값을 남깁니다.
 * 함수와 문구, 이미지 목록은 HTML에 적지 않고 `mount.tsx`가 다시 넣습니다.
 *
 * @param block 본문 바로 아래에 놓이는 컴포넌트입니다. `display: contents`에는 문단 간격(margin)이 적용되지 않아 나눕니다.
 */
const Marker = ({
  block = false,
  children,
  name,
  props,
}: {
  block?: boolean;
  children: ReactNode;
  name: IslandName;
  props: object;
}) => {
  const Tag = block ? 'div' : 'span';

  return (
    <Tag
      data-island={name}
      data-props={JSON.stringify(props)}
      style={block ? undefined : { display: 'contents' }}
    >
      {children}
    </Tag>
  );
};

/**
 * chaeditor가 그리는 본문에서 브라우저 동작이 필요한 부품에만 표시를 남깁니다.
 *
 * @param adapters 본문 전체에 넘기는 값입니다. 갤러리는 문구를 따로 받지 못해 여기서 넘깁니다.
 * @returns chaeditor의 `renderers`에 넘길 부품입니다.
 */
export const createIslandRenderers = ({
  imageViewerLabels,
}: MarkdownRendererHostAdapters): PartialRichMarkdownRendererRegistry => ({
  gallery: ({ key, segment }) => {
    const props = { galleryId: key, items: segment.items };

    return (
      <Marker block key={key} name="MarkdownGallery" props={props}>
        <MarkdownGallery {...props} imageViewerLabels={imageViewerLabels} />
      </Marker>
    );
  },
  // 이미지마다 전체 이미지 목록을 적으면 이미지 수의 제곱만큼 커집니다. 목록은 본문에 한 번만 둡니다.
  image: ({ imageViewerLabels: labels, viewerItems, ...props }) => (
    <Marker name="MarkdownImage" props={props}>
      <MarkdownImage {...props} imageViewerLabels={labels} viewerItems={viewerItems} />
    </Marker>
  ),
  linkPreview: ({ fetchLinkPreviewMeta: _fetchLinkPreviewMeta, ...props }) => (
    <Marker name="LinkEmbedCard" props={props}>
      <LinkEmbedCard {...props} />
    </Marker>
  ),
  mermaid: props => (
    <Marker block name="MarkdownMermaid" props={props}>
      <MarkdownMermaid {...props} />
    </Marker>
  ),
  // 스포일러 안의 글은 값으로 보낼 수 없어서, 브라우저가 이 요소의 HTML을 그대로 다시 씁니다.
  spoiler: ({ children, ...props }) => (
    <Marker name="MarkdownSpoilerButton" props={props}>
      <MarkdownSpoilerButton {...props}>
        <span data-island-children style={{ display: 'contents' }}>
          {children}
        </span>
      </MarkdownSpoilerButton>
    </Marker>
  ),
});
