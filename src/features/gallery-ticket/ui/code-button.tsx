import React, { type ReactNode } from 'react';
import { css, cx } from 'styled-system/css';

import { Button } from '@/shared/ui/button/button';
import { LockIcon } from '@/shared/ui/icons/app-icons';

type CodeButtonProps = {
  /** 코드로 얻는 것입니다. 코드를 넣으라는 말은 누른 뒤의 창에서 합니다. */
  children: ReactNode;
  className?: string;
  onClick: () => void;
};

/** 코드를 넣는 창을 여는 작은 버튼입니다. 이력서와 갤러리가 같은 것을 씁니다. */
export const CodeButton = ({ children, className, onClick }: CodeButtonProps) => (
  <Button
    aria-haspopup="dialog"
    className={cx(buttonClass, className)}
    leadingVisual={<LockIcon aria-hidden color="muted" size="sm" />}
    onClick={onClick}
    type="button"
  >
    {children}
  </Button>
);

const buttonClass = css({ flexShrink: '0', whiteSpace: 'nowrap', fontWeight: 'medium' });
