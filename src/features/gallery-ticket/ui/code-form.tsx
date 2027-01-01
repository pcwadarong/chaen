import React, { type RefObject, useActionState, useEffect, useId, useRef } from 'react';
import { css } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import { enterGallery } from '@/features/gallery-ticket/api/enter-gallery';
import {
  type ActionResult,
  createActionFailure,
  createInitialActionResult,
} from '@/shared/lib/action/action-result';
import { Button } from '@/shared/ui/button/button';
import { Input } from '@/shared/ui/input/input';

type CodeFormProps = {
  /** 창을 열자마자 코드를 칠 수 있게, 여는 쪽이 초점을 줄 입력칸입니다. 확인하는 동안은 비어 있습니다. */
  inputRef: RefObject<HTMLInputElement | null>;
  /** 이미 연 코드가 있는지 확인하는 중입니다. 곧 다른 내용으로 바뀔 수 있어 숨겨 둡니다. */
  isChecking?: boolean;
  /** 코드가 맞을 때, 그 코드로 열린 주소와 함께 부릅니다. 보여줄 오류가 있으면 그 문구를 돌려줍니다. */
  onAccept: (path: string) => Promise<string | null> | string | null;
};

/**
 * 받은 코드를 확인합니다. 작품과 문서가 같은 코드를 쓰므로 어디서 넣어도 허용된 것이 모두 열립니다.
 */
export const CodeForm = ({ inputRef, isChecking = false, onAccept }: CodeFormProps) => {
  const t = useTranslations('Access');
  const locale = useLocale();
  const inputId = useId();
  const errorId = useId();
  const wasChecking = useRef(isChecking);
  const [result, submit, isSending] = useActionState(
    async (previous: ActionResult<string>, formData: FormData): Promise<ActionResult<string>> => {
      const entered = await enterGallery(previous, formData);
      const problem = entered.ok && entered.data ? await onAccept(entered.data) : null;

      return problem ? createActionFailure<string>(problem) : entered;
    },
    createInitialActionResult<string>(),
  );

  // 확인이 끝나 칸이 나타났을 때와 코드가 틀렸을 때 바로 칠 수 있게 합니다.
  // 처음 그릴 때는 창에 맡깁니다. 여기서 먼저 옮기면 창이 닫힐 때 돌아갈 버튼을 잊습니다.
  useEffect(() => {
    if (wasChecking.current || result.errorMessage) inputRef.current?.focus();
    wasChecking.current = isChecking;
  }, [inputRef, isChecking, result]);

  return (
    <form action={submit} className={formClass} data-checking={isChecking || undefined}>
      <input name="locale" type="hidden" value={locale} />
      <label className={labelClass} htmlFor={inputId}>
        {t('codeLabel')}
      </label>
      <div className={rowClass}>
        <Input
          aria-describedby={result.errorMessage ? errorId : undefined}
          aria-invalid={result.errorMessage ? true : undefined}
          autoCapitalize="characters"
          autoComplete="off"
          className={inputClass}
          id={inputId}
          maxLength={100}
          name="code"
          placeholder="XXXXX-XXXXX"
          ref={isChecking ? undefined : inputRef}
          required
          spellCheck={false}
        />
        <Button
          className={submitClass}
          disabled={isSending || result.ok}
          tone="black"
          type="submit"
        >
          {t('codeSubmit')}
        </Button>
      </div>
      <p className={errorClass} id={errorId} role="alert">
        {result.errorMessage}
      </p>
    </form>
  );
};

const formClass = css({
  display: 'grid',
  gap: '2',
  '&[data-checking]': { visibility: 'hidden' },
});

const labelClass = css({ color: 'muted', fontSize: 'sm' });

const rowClass = css({ display: 'flex', gap: '2' });

const inputClass = css({
  flex: '1',
  minWidth: '0',
  // 공용 입력칸의 같은 속성을 이깁니다.
  '&&': {
    width: 'auto',
    px: '4',
    borderRadius: 'full',
    fontFamily: 'mono',
    background: 'surface',
  },
});

const submitClass = css({ flexShrink: '0', px: '5', borderRadius: 'full' });

const errorClass = css({ color: 'error', fontSize: 'sm', _empty: { display: 'none' } });
