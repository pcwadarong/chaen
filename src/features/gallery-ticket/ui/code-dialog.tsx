import React, { type ReactNode, type RefObject, useId } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { sceneGlassPanelClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
import { Modal } from '@/shared/ui/modal/modal';

type CodeDialogProps = {
  children: ReactNode;
  /** 열렸을 때 초점을 줄 곳입니다. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** 3D 장면 위에서는 뒤가 비치는 유리로 뜹니다. */
  isOverScene?: boolean;
  onClose: () => void;
  title: string;
  titleRef?: RefObject<HTMLHeadingElement | null>;
};

/** 코드를 넣고 그 결과를 받는 창의 틀입니다. */
export const CodeDialog = ({
  children,
  initialFocusRef,
  isOverScene = false,
  onClose,
  title,
  titleRef,
}: CodeDialogProps) => {
  const t = useTranslations('Access');
  const titleId = useId();

  return (
    <Modal
      ariaLabelledBy={titleId}
      closeAriaLabel={t('close')}
      initialFocusRef={initialFocusRef}
      isOpen
      isOverScene={isOverScene}
      onClose={onClose}
    >
      <div
        className={cx(
          isOverScene ? cx(sceneGlassThemeClass, sceneGlassPanelClass) : pagePanelClass,
          panelClass,
        )}
      >
        <h2 className={titleClass} id={titleId} ref={titleRef} tabIndex={-1}>
          {title}
        </h2>
        {children}
      </div>
    </Modal>
  );
};

const pagePanelClass = css({ borderRadius: '3xl', background: 'surface', color: 'text' });

const panelClass = css({
  display: 'grid',
  gap: '4',
  width: '[min(24rem, calc(100vw - 2rem))]',
  p: '6',
});

/* 오른쪽 위에는 창의 닫기 버튼이 옵니다. */
const titleClass = css({ pr: '10', fontSize: 'lg', fontWeight: 'bold', outline: 'none' });
