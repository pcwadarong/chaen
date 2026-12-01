'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { useActionState, useId } from 'react';
import { css, cx } from 'styled-system/css';

import { enterGallery } from '@/features/gallery-ticket/api/enter-gallery';
import { type ActionResult, createInitialActionResult } from '@/shared/lib/action/action-result';
import { loadDocument } from '@/shared/lib/dom/load-document';
import { Button } from '@/shared/ui/button/button';
import { Input } from '@/shared/ui/input/input';

/**
 * 코드를 확인하고, 맞으면 열린 관으로 이동합니다.
 * 입장권이 생기면 이 화면이 먼저 관으로 바뀌어 폼이 사라질 수 있어, 효과가 아니라 여기서 이동합니다.
 */
const enterAndLoad = async (previousResult: ActionResult<string>, formData: FormData) => {
  const result = await enterGallery(previousResult, formData);
  if (result.ok && result.data) loadDocument(result.data);

  return result;
};

/**
 * 코드를 받는 매표소입니다.
 */
export const TicketForm = ({ className }: { className?: string }) => {
  const t = useTranslations('Gallery');
  const locale = useLocale();
  const inputId = useId();
  const errorId = useId();
  const [result, formAction, isPending] = useActionState(
    enterAndLoad,
    createInitialActionResult<string>(),
  );

  return (
    <form action={formAction} className={cx(formClass, className)}>
      <input name="locale" type="hidden" value={locale} />
      <label className={labelClass} htmlFor={inputId}>
        {t('ticketLabel')}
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
          required
          spellCheck={false}
        />
        <Button disabled={isPending || result.ok} tone="black" type="submit">
          {t('ticketSubmit')}
        </Button>
      </div>
      <p className={errorClass} id={errorId} role="alert">
        {result.errorMessage}
      </p>
    </form>
  );
};

/* 양옆에 반원 홈이 파인 종이 티켓 모양입니다. */
const formClass = css({
  display: 'grid',
  gap: '3',
  width: 'full',
  maxWidth: 'lg',
  px: '8',
  py: '6',
  background: 'surfaceMuted',
  borderRadius: 'xl',
  maskImage:
    '[radial-gradient(circle 0.75rem at 0 50%, transparent 98%, black), radial-gradient(circle 0.75rem at 100% 50%, transparent 98%, black)]',
  maskComposite: '[intersect]',
});

const labelClass = css({ fontWeight: 'semibold' });

const rowClass = css({ display: 'flex', gap: '2', flexWrap: 'wrap' });

const inputClass = css({
  flex: '[1 1 10rem]',
  width: 'auto',
  fontFamily: 'mono',
  letterSpacing: 'wider',
  background: 'surface',
});

const errorClass = css({ color: 'error', fontSize: 'sm', _empty: { display: 'none' } });
