import React from 'react';
import { css } from 'styled-system/css';

import { Button } from '@/shared/ui/button/button';
import { LockIcon, LockOpenIcon, SendIcon } from '@/shared/ui/icons/app-icons';

type GuestbookComposeActionsProps = {
  allowSecretToggle: boolean;
  /** 작성 본문 아래 한 줄을 쓰는 패널에서는 모바일에서도 이름을 표시합니다. */
  showLabels?: boolean;
  isSecret: boolean;
  isSubmitting: boolean;
  secretCheckboxName?: string;
  onSecretChange: (checked: boolean) => void;
  secretCheckboxId: string;
  secretLabel: string;
  submitLabel: string;
};

/** 비밀글 토글과 전송 버튼 액션 영역을 렌더링합니다. */
const CommentComposeActionsBase = ({
  allowSecretToggle,
  showLabels = false,
  isSecret,
  isSubmitting,
  secretCheckboxName = 'isSecret',
  onSecretChange,
  secretCheckboxId,
  secretLabel,
  submitLabel,
}: GuestbookComposeActionsProps) => (
  <div className={showLabels ? panelActionsClass : rightActionsClass}>
    {allowSecretToggle ? (
      <div className={secretControlGroupClass}>
        <input
          id={secretCheckboxId}
          aria-label={secretLabel}
          checked={isSecret}
          className={secretCheckboxClass}
          name={secretCheckboxName}
          onChange={event => onSecretChange(event.target.checked)}
          type="checkbox"
        />
        <label
          aria-label={secretLabel}
          className={showLabels ? panelSecretClass : secretToggleLabelClass}
          data-checked={isSecret ? 'true' : 'false'}
          htmlFor={secretCheckboxId}
        >
          {showLabels ? (
            secretLabel
          ) : (
            <span
              aria-hidden
              className={secretIconStackClass}
              data-checked={isSecret ? 'true' : 'false'}
            >
              <LockOpenIcon className={secretIconOpenClass} size="lg" />
              <LockIcon className={secretIconClosedClass} size="lg" />
            </span>
          )}
        </label>
      </div>
    ) : null}
    <Button
      className={submitButtonClass}
      disabled={isSubmitting}
      leadingVisual={<SendIcon aria-hidden size="md" />}
      tone="black"
      type="submit"
    >
      {showLabels ? submitLabel : <span className={submitLabelTextClass}>{submitLabel}</span>}
    </Button>
  </div>
);

CommentComposeActionsBase.displayName = 'CommentComposeActions';

export const CommentComposeActions = React.memo(CommentComposeActionsBase);

const secretControlGroupClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '1',
});

const panelActionsClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '4',
  flexWrap: 'wrap',
  '& button': { minHeight: '11', minWidth: '[7rem]' },
});
const panelSecretClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '11',
  px: '1',
  fontSize: 'sm',
  fontWeight: 'medium',
  cursor: 'pointer',
});

const rightActionsClass = css({
  display: 'inline-flex',
  gap: '2',
  flex: '[0 0 auto]',
  marginLeft: 'auto',
  alignSelf: 'flex-end',
});

const secretToggleLabelClass = css({
  p: '0',
  width: '[2.25rem]',
  height: '[2.25rem]',
  borderRadius: 'full',
  background: 'transparent',
  color: 'muted',
  border: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  lineHeight: '[0]',
  cursor: 'pointer',
  transition: '[color 180ms ease]',
  _hover: {
    background: 'transparent',
    color: 'text',
  },
  'input:focus-visible + &': {
    background: 'transparent',
    color: 'text',
  },
});

const secretIconStackClass = css({
  position: 'relative',
  width: '[1.125rem]',
  height: '[1.125rem]',
  display: 'inline-block',
  transform: 'translateY(-1px)',
});

const secretIconOpenClass = css({
  position: 'absolute',
  inset: '0',
  opacity: '0.8',
  transition: 'opacity',
  '[data-checked="true"] &': {
    opacity: '0',
  },
  'label:hover &': {
    opacity: '0',
  },
});

const secretIconClosedClass = css({
  position: 'absolute',
  inset: '0',
  opacity: '0',
  transition: 'opacity',
  '[data-checked="true"] &': {
    opacity: '0.8',
  },
  'label:hover &': {
    opacity: '0.8',
  },
});

const secretCheckboxClass = css({
  width: '4',
  height: '4',
  m: '0',
  display: 'block',
  accentColor: 'primary',
});

const submitButtonClass = css({
  '--compose-send-ready-scale': '1',
  '--compose-send-press-scale': '1',
  fontSize: 'md',
  fontWeight: 'semibold',
  px: '4',
  transform: '[scale(calc(var(--compose-send-ready-scale) * var(--compose-send-press-scale)))]',
  // 살짝 튕기며 커지는 곡선이라 본문이 채워지는 순간 버튼이 준비됐다는 신호가 됩니다.
  transition:
    '[transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease, background-color 200ms ease]',
  '& svg': {
    transition: '[transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)]',
  },
  // 빈 본문은 흐리게만 둡니다. disabled로 막으면 빈 폼 제출 시 브라우저 검증 안내가 뜨지 않습니다.
  '[data-compose-empty="true"] &': {
    '--compose-send-ready-scale': '0.92',
    opacity: '0.72',
  },
  _active: {
    '--compose-send-press-scale': '0.94',
    '& svg': {
      transform: '[translate(3px, -3px)]',
    },
  },
  '@media (hover: hover)': {
    '&:hover svg': {
      transform: '[translate(2px, -2px) rotate(-8deg)]',
    },
  },
  _motionReduce: {
    transform: '[none]',
    transition: '[opacity 200ms ease, background-color 200ms ease]',
    '& svg': {
      transform: '[none]',
      transition: '[none]',
    },
  },
  // 본문 입력과 한 줄을 나눠 쓰는 구간에서는 아이콘만 남겨 입력 폭을 돌려줍니다.
  _mobileLargeDown: {
    px: '3',
  },
});

const submitLabelTextClass = css({
  _mobileLargeDown: {
    srOnly: true,
  },
});
