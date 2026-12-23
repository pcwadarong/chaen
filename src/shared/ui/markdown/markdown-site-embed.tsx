import { resolveSiteEmbedFrame, type SiteEmbedReference } from 'chaeditor/core';
import React from 'react';
import { css } from 'styled-system/css';

type MarkdownSiteEmbedProps = {
  reference: SiteEmbedReference;
};

const PROVIDER_LABELS: Record<SiteEmbedReference['provider'], string> = {
  behance: 'Behance',
  codepen: 'CodePen',
  figma: 'Figma',
};

/**
 * CodePen, Figma, Behance 구문을 iframe으로 렌더링합니다.
 * 비공개 파일이나 임베드를 막은 작업물은 에러 없이 빈 칸으로 보이므로, 원본 링크를 항상 함께 보여줍니다.
 *
 * @param props 임베드할 작업물 정보입니다.
 * @returns 임베드와 원본 링크를 반환합니다. 올바르지 않은 값이면 `null`을 반환합니다.
 */
export const MarkdownSiteEmbed = ({ reference }: MarkdownSiteEmbedProps) => {
  const frame = resolveSiteEmbedFrame(reference);

  if (!frame) return null;

  return (
    <figure className={figureClass}>
      <div
        className={frameClass}
        style={frame.height ? { height: frame.height } : { aspectRatio: frame.aspectRatio }}
      >
        <iframe
          allow="clipboard-write; fullscreen"
          allowFullScreen
          className={iframeClass}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={frame.src}
          title={frame.title}
        />
      </div>
      <figcaption className={captionClass}>
        <a
          className={sourceLinkClass}
          href={frame.originalUrl}
          rel="noreferrer noopener"
          target="_blank"
        >
          View on {PROVIDER_LABELS[reference.provider]}
        </a>
      </figcaption>
    </figure>
  );
};

const figureClass = css({
  display: 'grid',
  gap: '2',
  margin: '0',
  width: 'full',
});

const frameClass = css({
  position: 'relative',
  width: 'full',
  overflow: 'hidden',
  borderRadius: 'xl',
  border: '[1px solid var(--colors-border)]',
  background: 'surfaceMuted',
});

const iframeClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  border: '[0]',
});

const captionClass = css({
  display: 'flex',
  justifyContent: 'flex-end',
  fontSize: 'xs',
});

const sourceLinkClass = css({
  color: 'muted',
  textDecoration: 'underline',
  textUnderlineOffset: '[2px]',
  _hover: {
    color: 'text',
  },
  _focusVisible: {
    outline: '[2px solid var(--colors-primary)]',
    outlineOffset: '[2px]',
  },
});
