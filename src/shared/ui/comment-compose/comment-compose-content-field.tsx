import type { KeyboardEvent, ReactNode } from 'react';
import React from 'react';
import { css } from 'styled-system/css';

import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { Textarea } from '@/shared/ui/textarea/textarea';

type CommentComposeContentFieldProps = {
  characterCountId: string;
  characterCountLabel: string;
  charCountText: string;
  contentId: string;
  contentLabel: string;
  contentName?: string;
  contentShortcutHint: string;
  contentShortcutHintId: string;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaAutoResize?: boolean;
  textareaRows?: number;
  textPlaceholder: string;
  trailingActions?: ReactNode;
  value: string;
};

/** 본문 입력과 보조 메타(단축키/글자 수)를 렌더링합니다. */
const CommentComposeContentFieldBase = ({
  characterCountId,
  characterCountLabel,
  charCountText,
  contentId,
  contentLabel,
  contentName = 'content',
  contentShortcutHint,
  contentShortcutHintId,
  onChange,
  onKeyDown,
  textareaAutoResize = true,
  textareaRows = 1,
  textPlaceholder,
  trailingActions,
  value,
}: CommentComposeContentFieldProps) => (
  <div className={textareaWrapClass}>
    <div className={fieldRowClass}>
      <label className={fieldWrapClass} htmlFor={contentId}>
        <span className={srOnlyClass}>{contentLabel}</span>
        <Textarea
          aria-describedby={`${contentShortcutHintId} ${characterCountId}`}
          aria-label={contentLabel}
          autoResize={textareaAutoResize}
          id={contentId}
          maxLength={3000}
          name={contentName}
          onChange={event => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={textPlaceholder}
          required
          rows={textareaRows}
          value={value}
        />
      </label>
      {trailingActions}
    </div>
    <div className={textareaMetaClass}>
      <p className={helperTextClass} id={contentShortcutHintId}>
        {contentShortcutHint}
      </p>
      <p aria-live="polite" className={countClass} id={characterCountId} role="status">
        {characterCountLabel}: {charCountText}
      </p>
    </div>
  </div>
);

CommentComposeContentFieldBase.displayName = 'CommentComposeContentField';

export const CommentComposeContentField = React.memo(CommentComposeContentFieldBase);

const textareaWrapClass = css({
  display: 'grid',
  gap: '2',
});

const fieldRowClass = css({
  display: 'flex',
  alignItems: 'flex-end',
  gap: '2',
  minWidth: '0',
});

const fieldWrapClass = css({
  display: 'flex',
  flex: '1',
  minWidth: '0',
});

const textareaMetaClass = css({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '3',
  flexWrap: 'wrap',
  _mobileLargeDown: {
    // 접힌 상태의 본문은 비어 있어 '0/3000'이 자리만 차지합니다.
    '[data-compose-collapsed="true"] &': {
      srOnly: true,
    },
  },
});

const countClass = css({
  justifySelf: 'end',
  marginLeft: 'auto',
  color: 'muted',
  fontSize: 'sm',
});

const helperTextClass = css({
  color: 'muted',
  fontSize: 'sm',
  // 모바일 소프트 키보드에는 Ctrl/Cmd가 없습니다. 보조 설명으로만 남깁니다.
  _mobileLargeDown: {
    srOnly: true,
  },
});
