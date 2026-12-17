import type { ComponentProps, ReactNode } from 'react';

import { LinkEmbedCard as LinkEmbedCardView } from '@/shared/ui/markdown/link-embed-card';
import { MarkdownGallery as MarkdownGalleryView } from '@/shared/ui/markdown/markdown-gallery';
import { MarkdownImage as MarkdownImageView } from '@/shared/ui/markdown/markdown-image';
import { MarkdownMermaid as MarkdownMermaidView } from '@/shared/ui/markdown/markdown-mermaid';
import { MarkdownSpoilerButton as MarkdownSpoilerButtonView } from '@/shared/ui/markdown/markdown-spoiler-button';

import type { IslandName } from './types';

/**
 * 본문 속 컴포넌트를 그대로 그리고, 브라우저가 다시 연결할 수 있게 이름과 값을 남깁니다.
 * 함수인 값은 JSON에서 빠지고, 브라우저에서는 컴포넌트의 기본 함수를 씁니다.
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

export const LinkEmbedCard = (props: ComponentProps<typeof LinkEmbedCardView>) => (
  <Marker name="LinkEmbedCard" props={props}>
    <LinkEmbedCardView {...props} />
  </Marker>
);

export const MarkdownGallery = (props: ComponentProps<typeof MarkdownGalleryView>) => (
  <Marker block name="MarkdownGallery" props={props}>
    <MarkdownGalleryView {...props} />
  </Marker>
);

export const MarkdownMermaid = (props: ComponentProps<typeof MarkdownMermaidView>) => (
  <Marker block name="MarkdownMermaid" props={props}>
    <MarkdownMermaidView {...props} />
  </Marker>
);

/** 이미지마다 전체 이미지 목록을 적으면 이미지 수의 제곱만큼 커집니다. 목록은 본문에 한 번만 둡니다. */
export const MarkdownImage = ({
  node: _node,
  viewerItems,
  ...props
}: ComponentProps<typeof MarkdownImageView> & { node?: unknown }) => (
  <Marker name="MarkdownImage" props={props}>
    <MarkdownImageView {...props} viewerItems={viewerItems} />
  </Marker>
);

/** 스포일러 안의 글은 값으로 보낼 수 없어서, 브라우저가 이 요소의 HTML을 그대로 다시 씁니다. */
export const MarkdownSpoilerButton = ({
  children,
  ...props
}: ComponentProps<typeof MarkdownSpoilerButtonView>) => (
  <Marker name="MarkdownSpoilerButton" props={props}>
    <MarkdownSpoilerButtonView {...props}>
      <span data-island-children style={{ display: 'contents' }}>
        {children}
      </span>
    </MarkdownSpoilerButtonView>
  </Marker>
);
