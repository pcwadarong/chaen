import React, {
  type AnchorHTMLAttributes,
  Children,
  type ImgHTMLAttributes,
  isValidElement,
  type JSX,
  type ReactNode,
} from 'react';
import type { Components, Options } from 'react-markdown';
import rehypePrettyCode, { type Options as RehypePrettyCodeOptions } from 'rehype-pretty-code';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { css, cx } from 'styled-system/css';

import type { MarkdownRendererHostAdapters } from '@/entities/editor-core';
import type { MarkdownImageViewerItem } from '@/shared/lib/markdown/collect-markdown-images';
import {
  getLinkText,
  getMarkdownLinkRenderMode,
  isEmbedKeyword,
} from '@/shared/lib/markdown/link-embed';
import { getMarkdownColorPreset } from '@/shared/lib/markdown/markdown-color-presets';
import { normalizeHttpUrl } from '@/shared/lib/url/normalize-http-url';
import { LinkEmbedCard } from '@/shared/ui/markdown/link-embed-card';
import { MarkdownImage } from '@/shared/ui/markdown/markdown-image';
import { MarkdownMath } from '@/shared/ui/markdown/markdown-math';
import { MarkdownMermaid } from '@/shared/ui/markdown/markdown-mermaid';
import { MarkdownSpoilerButton } from '@/shared/ui/markdown/markdown-spoiler-button';

type MarkdownOptions = Pick<Options, 'components' | 'rehypePlugins' | 'remarkPlugins'>;
type MarkdownViewerConfig = {
  adapters?: MarkdownRendererHostAdapters;
  items?: MarkdownImageViewerItem[];
};
type MarkdownInlineDirective =
  | {
      type: 'background';
      value: string;
    }
  | {
      type: 'color';
      value: string;
    }
  | {
      background?: string;
      color?: string;
      type: 'style';
    }
  | {
      formula: string;
      type: 'math';
    }
  | {
      type: 'mark';
    }
  | {
      type: 'spoiler';
    }
  | {
      type: 'underline';
    };

/**
 * rehype-pretty-code에 전달할 코드 하이라이트 옵션입니다.
 */
const prettyCodeOptions: RehypePrettyCodeOptions = {
  defaultLang: 'plaintext',
  keepBackground: false,
  theme: 'github-dark',
};

/**
 * 외부 링크 여부를 판별합니다.
 */
const isExternalHref = (href?: string) => Boolean(href && /^https?:\/\//.test(href));

/**
 * inline custom syntax를 위해 markdown link href로 encode한 directive를 해석합니다.
 */
const parseMarkdownInlineDirective = (href?: string): MarkdownInlineDirective | null => {
  if (!href) return null;

  if (href.startsWith('#md-color:')) {
    return {
      type: 'color',
      value: href.slice('#md-color:'.length),
    };
  }

  if (href.startsWith('#md-bg:')) {
    return {
      type: 'background',
      value: href.slice('#md-bg:'.length),
    };
  }

  if (href.startsWith('#md-style:')) {
    const payload = href.slice('#md-style:'.length);
    const searchParams = new URLSearchParams(payload.replace(/;/g, '&'));
    const color = searchParams.get('color') ?? undefined;
    const background = searchParams.get('background') ?? undefined;

    return {
      background,
      color,
      type: 'style',
    };
  }

  if (href === '#md-mark:') {
    return { type: 'mark' };
  }

  if (href === '#md-spoiler:') {
    return { type: 'spoiler' };
  }

  if (href === '#md-underline:') {
    return { type: 'underline' };
  }

  if (href.startsWith('#md-math:')) {
    try {
      return {
        formula: decodeURIComponent(href.slice('#md-math:'.length)),
        type: 'math',
      };
    } catch {
      return null;
    }
  }

  return null;
};

/**
 * 코드 블럭 자식에서 표시용 언어명을 추출합니다.
 */
const getCodeBlockLanguage = (children: ReactNode) => {
  const firstChild = Children.toArray(children)[0];
  if (!isValidElement<JSX.IntrinsicElements['code']>(firstChild)) return 'text';

  const codeProps = firstChild.props as JSX.IntrinsicElements['code'] & Record<string, unknown>;
  const language = codeProps['data-language'];
  if (typeof language === 'string' && language.length > 0) return language;

  const className = codeProps.className;
  if (typeof className !== 'string') return 'text';

  return className.replace('language-', '') || 'text';
};

/**
 * 코드 블럭 스크롤 영역에 제공할 접근성 라벨을 생성합니다.
 */
const getCodeBlockAriaLabel = (children: ReactNode) =>
  `Code block: ${getCodeBlockLanguage(children)}`;

/**
 * 코드 블록 children에서 실제 코드 문자열을 재귀적으로 수집합니다.
 */
const getCodeBlockText = (children: ReactNode): string => {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (!children) return '';
  if (Array.isArray(children)) return children.map(getCodeBlockText).join('');
  if (isValidElement<{ children?: ReactNode }>(children)) {
    return getCodeBlockText(children.props.children);
  }

  return '';
};

/**
 * 현재 code 노드가 fenced code block인지 판별합니다.
 * rehype-pretty-code는 inline code에도 data attribute를 주입할 수 있어 className 기준으로만 구분합니다.
 */
const isBlockCode = ({
  className,
  node,
  props,
}: {
  className?: string;
  node?: { meta?: string | null; properties?: Record<string, unknown> } | null;
  props?: Record<string, unknown>;
}) => {
  if (className && className.length > 0) return true;

  const rawStyle = props?.style ?? node?.properties?.style;
  const styleText =
    typeof rawStyle === 'string'
      ? rawStyle
      : rawStyle && typeof rawStyle === 'object'
        ? Object.entries(rawStyle)
            .map(([key, value]) => `${key}:${String(value)}`)
            .join(';')
        : '';
  const dataMeta = props?.['data-meta'] ?? props?.['dataMeta'] ?? node?.properties?.['data-meta'];

  return Boolean(
    /display\s*:\s*grid/i.test(styleText) ||
    (typeof dataMeta === 'string' && dataMeta.length > 0) ||
    (typeof node?.meta === 'string' && node.meta.length > 0),
  );
};

/**
 * markdown 본문 이미지를 반응형 뷰어 트리거로 렌더링합니다.
 */
const renderMarkdownImage = ({
  alt,
  imageIndex,
  imageViewerLabels,
  src,
  viewerItems,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & {
  imageIndex?: number;
  imageViewerLabels?: MarkdownRendererHostAdapters['imageViewerLabels'];
  viewerItems?: MarkdownImageViewerItem[];
}) => {
  const resolvedAlt = alt ?? '';
  const resolvedImageIndex = imageIndex ?? 0;

  return (
    <MarkdownImage
      alt={resolvedAlt}
      className={markdownImageClass}
      imageIndex={resolvedImageIndex}
      imageViewerLabels={imageViewerLabels}
      src={src}
      viewerItems={viewerItems}
      {...props}
    />
  );
};

/**
 * Markdown AST 노드를 서비스 UI에 맞는 React 컴포넌트로 치환합니다.
 */
const createMarkdownComponents = ({
  adapters,
  items = [],
}: MarkdownViewerConfig = {}): Components => {
  let imageIndex = 0;
  const viewerItems = items.filter(item => item.src.trim().length > 0);

  return {
    a: ({ href, children, title, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => {
      const inlineDirective = parseMarkdownInlineDirective(href);

      if (inlineDirective?.type === 'color') {
        const preset = getMarkdownColorPreset(inlineDirective.value);

        return (
          <span
            className={markdownColoredTextClass}
            style={{ color: preset?.textColor ?? inlineDirective.value }}
          >
            {children}
          </span>
        );
      }

      if (inlineDirective?.type === 'background') {
        const preset = getMarkdownColorPreset(inlineDirective.value);

        return (
          <span
            className={markdownHighlightedTextClass}
            style={{
              backgroundColor: preset?.softBackgroundColor ?? `${inlineDirective.value}29`,
            }}
          >
            {children}
          </span>
        );
      }

      if (inlineDirective?.type === 'style') {
        const textPreset = inlineDirective.color
          ? getMarkdownColorPreset(inlineDirective.color)
          : null;
        const backgroundPreset = inlineDirective.background
          ? getMarkdownColorPreset(inlineDirective.background)
          : null;

        return (
          <span
            className={cx(
              inlineDirective.background ? markdownHighlightedTextClass : undefined,
              inlineDirective.color ? markdownColoredTextClass : undefined,
            )}
            style={{
              backgroundColor: inlineDirective.background
                ? (backgroundPreset?.softBackgroundColor ?? `${inlineDirective.background}29`)
                : undefined,
              color: inlineDirective.color
                ? (textPreset?.textColor ?? inlineDirective.color)
                : undefined,
            }}
          >
            {children}
          </span>
        );
      }

      if (inlineDirective?.type === 'spoiler') {
        return <MarkdownSpoilerButton>{children}</MarkdownSpoilerButton>;
      }

      if (inlineDirective?.type === 'mark') {
        return <mark className={markdownKeySentenceClass}>{children}</mark>;
      }

      if (inlineDirective?.type === 'underline') {
        return <u className={markdownUnderlineClass}>{children}</u>;
      }

      if (inlineDirective?.type === 'math') {
        return <MarkdownMath formula={inlineDirective.formula} />;
      }

      const normalizedHref = normalizeHttpUrl(href);
      const linkText = getLinkText(children);
      const renderMode = isEmbedKeyword(children) ? 'embed' : getMarkdownLinkRenderMode(title);

      if (normalizedHref && renderMode === 'preview') {
        return (
          <LinkEmbedCard
            fallbackLabel={linkText || normalizedHref}
            fetchLinkPreviewMeta={adapters?.fetchLinkPreviewMeta}
            url={normalizedHref}
            variant="preview"
          />
        );
      }

      if (normalizedHref && (renderMode === 'card' || renderMode === 'embed')) {
        return (
          <LinkEmbedCard
            fallbackLabel={renderMode === 'embed' ? normalizedHref : linkText || normalizedHref}
            fetchLinkPreviewMeta={adapters?.fetchLinkPreviewMeta}
            url={normalizedHref}
            variant="card"
          />
        );
      }

      return (
        <a
          href={href}
          className={markdownLinkClass}
          rel={isExternalHref(href) ? 'noreferrer noopener' : undefined}
          target={isExternalHref(href) ? '_blank' : undefined}
          title={title}
          {...props}
        >
          {children}
        </a>
      );
    },
    blockquote: ({ children }) => (
      <blockquote className={markdownBlockquoteClass}>{children}</blockquote>
    ),
    code: ({ children, className, node, style, ...props }) => {
      const codeProps = {
        ...props,
        style,
      };

      if (isBlockCode({ className, node, props: codeProps })) {
        return (
          <code
            className={cx(markdownCodeBlockCodeClass, className)}
            style={style as React.CSSProperties | undefined}
            {...props}
          >
            {children}
          </code>
        );
      }

      return (
        <code className={cx(markdownInlineCodeClass, className)} {...props}>
          {children}
        </code>
      );
    },
    h1: ({ children }) => <h1 className={markdownH1Class}>{children}</h1>,
    h2: ({ children }) => <h2 className={markdownH2Class}>{children}</h2>,
    h3: ({ children }) => <h3 className={markdownH3Class}>{children}</h3>,
    h4: ({ children }) => <h4 className={markdownH4Class}>{children}</h4>,
    hr: () => <hr className={markdownHorizontalRuleClass} />,
    img: ({ alt, src, ...props }) => {
      const hasViewerSource = typeof src === 'string' && src.trim().length > 0;
      const currentImageIndex = hasViewerSource ? imageIndex : undefined;

      if (hasViewerSource) {
        imageIndex += 1;
      }

      return renderMarkdownImage({
        ...props,
        alt,
        imageIndex: currentImageIndex,
        imageViewerLabels: adapters?.imageViewerLabels,
        src,
        viewerItems,
      });
    },
    li: ({ children, className, ...props }) => (
      <li className={cx(markdownListItemClass, className)} {...props}>
        {children}
      </li>
    ),
    ol: ({ children, className, ...props }) => (
      <ol className={cx(markdownOrderedListClass, className)} {...props}>
        {children}
      </ol>
    ),
    p: ({ children, className, ...props }) => (
      <p className={cx(markdownParagraphClass, className)} {...props}>
        {children}
      </p>
    ),
    pre: ({ children, className, ...props }) =>
      getCodeBlockLanguage(children) === 'mermaid' ? (
        <MarkdownMermaid chart={getCodeBlockText(children).trim()} />
      ) : (
        <div className={markdownCodeBlockFrameClass}>
          <div className={markdownCodeBlockHeaderClass}>
            <div aria-hidden className={markdownTrafficLightRowClass}>
              <span className={cx(markdownTrafficLightClass, markdownTrafficLightRedClass)} />
              <span className={cx(markdownTrafficLightClass, markdownTrafficLightYellowClass)} />
              <span className={cx(markdownTrafficLightClass, markdownTrafficLightGreenClass)} />
            </div>
            <span className={markdownCodeBlockLanguageClass}>{getCodeBlockLanguage(children)}</span>
          </div>
          <pre
            aria-label={getCodeBlockAriaLabel(children)}
            className={
              className ? `${markdownCodeBlockPreClass} ${className}` : markdownCodeBlockPreClass
            }
            tabIndex={0}
            {...props}
          >
            {children}
          </pre>
        </div>
      ),
    table: ({ children }) => (
      <div aria-label="Markdown table" className={markdownTableScrollClass} tabIndex={0}>
        <table className={markdownTableClass}>{children}</table>
      </div>
    ),
    th: ({ children, className, ...props }) => (
      <th className={className} suppressHydrationWarning {...props}>
        {children}
      </th>
    ),
    ul: ({ children, className, ...props }) => (
      <ul className={cx(markdownUnorderedListClass, className)} {...props}>
        {children}
      </ul>
    ),
  };
};

/**
 * 서버/클라이언트에서 공통으로 사용할 markdown 렌더링 옵션을 구성합니다.
 */
export const getMarkdownOptions = ({
  adapters,
  items,
}: MarkdownViewerConfig = {}): MarkdownOptions => ({
  components: createMarkdownComponents({ adapters, items }),
  rehypePlugins: [[rehypePrettyCode, prettyCodeOptions]],
  remarkPlugins: [remarkGfm, remarkBreaks],
});

/**
 * 주변 요소와의 관계 스타일
 * 블록 간 거리, 형제/부모-자식 관계, 다음 요소와의 관계
 */
export const markdownBodyClass = css({
  minWidth: '0',
  overflowX: 'hidden',
  color: 'text',
  fontSize: 'md',
  lineHeight: 'loose',
  '&:lang(ja) :is(p, li, blockquote, h1, h2, h3, h4, td, th)': {
    wordBreak: 'break-all',
    overflowWrap: 'anywhere',
  },
  '& > * + *': {
    mt: '5',
  },
  '& > :is(h1, h2, h3, h4)': {
    mt: '7',
    mb: '0',
  },
  '& > :is(h1, h2, h3, h4) + *': {
    mt: '5',
  },
  '& ul, & ol': {
    my: '3',
  },
  '& li > ul, & li > ol': {
    mt: '1',
  },
  '& ul ul, & ul ol, & ol ul, & ol ol': {
    mt: '1',
  },
  '& ul ul': {
    pl: '[1.5rem]',
  },
  '& li + li': {
    mt: '1',
  },
});

// ----------------
// 개별 요소 스타일

const markdownLinkClass = css({
  color: 'primary',
  textDecoration: 'underline',
  textDecorationThickness: '[0.08em]',
  textUnderlineOffset: '[0.18em]',
  _focusVisible: {
    outline: '[2px solid var(--colors-primary)]',
    outlineOffset: '[2px]',
  },
});

const markdownBlockquoteClass = css({
  m: '0',
  px: '5',
  py: '4',
  borderLeft: '[4px solid var(--colors-primary)]',
  borderRadius: 'xs',
  background: 'surfaceMuted',
  color: 'text',
});

const markdownParagraphClass = css({
  wordBreak: 'keep-all',
});

const markdownUnorderedListClass = css({
  pl: '0',
  listStyle: 'none',
  '& > li:not(.task-list-item)': {
    position: 'relative',
    pl: '[1.25rem]',
    listStyle: 'none',
  },
  '& > li:not(.task-list-item)::before': {
    content: '""',
    position: 'absolute',
    left: '[0.35rem]',
    top: '[0.9em]',
    width: '[0.33rem]',
    height: '[0.33rem]',
    borderRadius: 'full',
    background: '[currentColor]',
    opacity: '0.7',
    transform: 'translateY(-50%)',
  },
  '& ul': {
    pl: '[1.5rem]',
  },
  '& ul > li:not(.task-list-item)::before': {
    width: '[0.28rem]',
    height: '[0.28rem]',
  },
});

const markdownOrderedListClass = css({
  pl: '[1.75rem]',
  listStyle: 'decimal',
  '& > li::marker': {
    color: 'muted',
    fontWeight: 'semibold',
  },
});

const markdownListItemClass = css({
  wordBreak: 'keep-all',
  '& > p:only-child': {
    display: 'inline',
  },
});

const markdownInlineCodeClass = css({
  px: '[0.375rem]',
  py: '[0.125rem]',
  borderRadius: 'xs',
  background: 'primarySubtle',
  border: '[1px solid var(--colors-primary-muted)]',
  fontFamily: 'mono',
  fontSize: '[0.95em]',
});

const markdownCodeBlockCodeClass = css({
  display: 'grid',
  color: '[rgb(248 250 252)]',
  fontFamily: 'mono',
  fontSize: '[0.95rem]',
  lineHeight: 'relaxed',
});

export const markdownH1Class = css({
  fontSize: '[clamp(2rem, 4vw, 2.5rem)]',
  lineHeight: 'tight',
  letterSpacing: '[-0.04em]',
  fontWeight: 'bold',
});

export const markdownH2Class = css({
  fontSize: '[clamp(1.5rem, 3vw, 2rem)]',
  lineHeight: 'tight',
  letterSpacing: '[-0.035em]',
  fontWeight: 'bold',
});

export const markdownH3Class = css({
  fontSize: '[clamp(1.25rem, 2.4vw, 1.5rem)]',
  lineHeight: 'snug',
  letterSpacing: '[-0.03em]',
  fontWeight: 'bold',
});

export const markdownH4Class = css({
  fontSize: 'xl',
  lineHeight: 'snug',
  letterSpacing: '[-0.02em]',
  fontWeight: 'bold',
});

const markdownUnderlineClass = css({
  textDecoration: 'underline',
  textUnderlineOffset: '[0.18em]',
  textDecorationThickness: '[0.08em]',
});

const markdownHorizontalRuleClass = css({
  border: '[0]',
  height: '[1px]',
  background: 'border',
  my: '8',
});

const markdownColoredTextClass = css({
  fontWeight: 'medium',
});

const markdownHighlightedTextClass = css({
  display: 'inline',
  px: '[0.25rem]',
  py: '[0.08rem]',
  borderRadius: '[0.35rem]',
  fontWeight: 'medium',
});

const markdownKeySentenceClass = css({
  px: '[0.25rem]',
  py: '[0.08rem]',
  borderRadius: '[0.35rem]',
  background: 'primaryMuted',
  color: 'text',
  fontWeight: 'medium',
  boxDecorationBreak: 'clone',
});

const markdownCodeBlockFrameClass = css({
  overflow: 'hidden',
  border: '[1px solid var(--colors-border)]',
  borderRadius: '[1rem]',
  background: '[linear-gradient(180deg, #1D1E23, #111216)]',
  boxShadow: '[0 1.125rem 1.75rem rgb(15 23 42 / 0.14)]',
});

const markdownCodeBlockHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  px: '[1rem]',
  py: '[0.75rem]',
  borderBottom: '[1px solid rgb(255 255 255 / 0.1)]',
});

const markdownTrafficLightRowClass = css({
  display: 'inline-flex',
  gap: '[0.45rem]',
});

const markdownTrafficLightClass = css({
  display: 'block',
  width: '[0.75rem]',
  height: '[0.75rem]',
  borderRadius: 'full',
});

const markdownTrafficLightRedClass = css({
  background: '[#ff5f57]',
});

const markdownTrafficLightYellowClass = css({
  background: '[#febc2e]',
});

const markdownTrafficLightGreenClass = css({
  background: '[#28c840]',
});

const markdownCodeBlockLanguageClass = css({
  color: '[rgb(226 232 240 / 0.92)]',
  fontFamily: 'mono',
  fontSize: 'xs',
  letterSpacing: '[0.08em]',
  textTransform: 'uppercase',
});

const markdownCodeBlockPreClass = css({
  m: '0',
  overflowX: 'auto',
  p: '[1rem]',
  color: '[rgb(248 250 252)]',
  _focusVisible: {
    outline: '[2px solid var(--colors-primary)]',
    outlineOffset: '[-2px]',
  },
  '&[data-language="plaintext"] code span': {
    color: '[rgb(248 250 252) !important]',
  },
  '&[data-language="text"] code span': {
    color: '[rgb(248 250 252) !important]',
  },
});

const markdownTableScrollClass = css({
  width: 'full',
  maxWidth: 'full',
  minWidth: '0',
  overflowX: 'auto',
  overflowY: 'hidden',
  WebkitOverflowScrolling: 'touch',
  _focusVisible: {
    outline: '[2px solid var(--colors-primary)]',
    outlineOffset: '[2px]',
  },
});

const markdownTableClass = css({
  width: 'full',
  minWidth: '[32rem]',
  borderCollapse: 'collapse',
  borderSpacing: '0',
  overflow: 'hidden',
  border: '[1px solid var(--colors-border)]',
  borderRadius: 'sm',
  '& th, & td': {
    px: '[1rem]',
    py: '[0.85rem]',
    borderBottom: '[1px solid var(--colors-border)]',
    textAlign: 'left',
    verticalAlign: 'top',
  },
  '& td img, & th img': {
    maxWidth: '[min(100%, 18rem)]',
    height: 'auto',
  },
  '& th': {
    background: 'surfaceMuted',
    fontWeight: '[700]',
  },
  '& tr:last-child td': {
    borderBottom: 'none',
  },
});

const markdownImageClass = css({
  display: 'block',
  maxWidth: 'full',
  height: 'auto',
  borderRadius: 'lg',
});

/**
 * 비어 있는 markdown 본문에 사용할 대체 문구 스타일입니다.
 */
export const markdownEmptyTextClass = css({
  color: 'muted',
});
