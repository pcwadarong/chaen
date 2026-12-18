import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import type { ProjectListItem } from '@/entities/project/model/types';
import { ProjectShowcase } from '@/widgets/project-showcase/ui/project-showcase';

type HomeHeroWebUiProps = {
  readonly contentRef?: React.RefObject<HTMLDivElement | null>;
  readonly isLoading?: boolean;
  readonly items: ProjectListItem[];
  readonly title: string;
  readonly wrapperRef?: React.RefObject<HTMLDivElement | null>;
};

/** 3D 캔버스 위에서 페이드 인되는 실제 HTML UI 레이어입니다. */
export const HomeHeroWebUi = ({
  contentRef,
  isLoading = false,
  items,
  title,
  wrapperRef,
}: HomeHeroWebUiProps) => {
  const t = useTranslations('Home');
  return (
    <div className={wrapperClass} id="web-ui" ref={wrapperRef}>
      <div className={gridBridgeClass}>
        <div className={contentClass} ref={contentRef}>
          <ProjectShowcase
            emptyText={t('emptyProjects')}
            isLoading={isLoading}
            items={items}
            loadingText={t('loadingProjects')}
            srOnlyHeader={{
              description: t('showcaseScreenReaderDescription'),
              title,
            }}
          />
        </div>
      </div>
    </div>
  );
};

const wrapperClass = css({
  position: 'absolute',
  inset: '0',
  zIndex: '2',
  display: 'flex',
  alignItems: 'stretch',
  justifyContent: 'center',
  padding:
    '[clamp(var(--spacing-18), 8vh, var(--spacing-24)) var(--spacing-0) clamp(var(--spacing-8), 5vh, var(--spacing-12))]',
  backgroundColor: 'surface',
  opacity: '0',
  pointerEvents: 'none',
  willChange: 'opacity, transform',
});

const gridBridgeClass = css({
  width: 'full',
  minHeight: 'full',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
});

const contentClass = css({
  width: 'full',
  maxWidth: 'contentWide',
  boxSizing: 'border-box',
  pl: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
});
