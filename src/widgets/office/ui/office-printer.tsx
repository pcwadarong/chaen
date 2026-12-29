import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import React, { type RefObject, useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { PdfFileDownloadOption, PdfFileKind } from '@/entities/pdf-file/model/types';
import { pdf } from '@/shared/lib/query/query-keys';
import type { PrinterState } from '@/widgets/office/model/office';

type PrinterProps = {
  onPrintState: (state: PrinterState) => void;
  paperRef: RefObject<HTMLAnchorElement | null>;
};
type Choice = PdfFileKind | 'companyCode';
type Paper = string | Blob;
const choices: Choice[] = ['resume', 'portfolio', 'companyCode'];

/** 프린터에서 고른 문서 한 장만 유지하고, 처음으로 돌아가면 인쇄를 중단합니다. */
export const OfficePrinter = ({ onPrintState, paperRef }: PrinterProps) => {
  const t = useTranslations('Office');
  const [choice, setChoice] = useState<Choice | null>(null);
  const [paper, setPaper] = useState<Paper | null>(null);
  if (!choice)
    return (
      <>
        <p role="status">{t('choose')}</p>
        <div className={rowClass}>
          {choices.map(kind => (
            <button key={kind} type="button" onClick={() => setChoice(kind)}>
              {t(kind)}
            </button>
          ))}
        </div>
      </>
    );
  return (
    <>
      {paper ? (
        <Output paper={paper} paperRef={paperRef} onPrintState={onPrintState} />
      ) : choice === 'companyCode' ? (
        <CompanyForm onPrint={setPaper} onPrintState={onPrintState} />
      ) : (
        <LanguagePicker kind={choice} onPrint={setPaper} />
      )}
      <button
        type="button"
        aria-label={t('return')}
        className={backClass}
        onClick={() => {
          setPaper(null);
          setChoice(null);
          onPrintState('idle');
        }}
      >
        <span aria-hidden="true">←</span>
      </button>
    </>
  );
};

/** 선택한 공개 문서만 기존 다운로드 캐시에서 찾고, 업로드된 언어만 노출합니다. */
const LanguagePicker = ({
  kind,
  onPrint,
}: {
  kind: PdfFileKind;
  onPrint: (href: string) => void;
}) => {
  const t = useTranslations('Office');
  const source = kind === 'resume' ? 'resume-page' : 'project-page';
  const { data, isPending, isError } = useQuery({
    queryKey: pdf.options(kind, source),
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/pdf/options/${kind}?source=${source}`, { signal });
      if (!response.ok) throw new Error('PDF options unavailable');
      return (await response.json()) as PdfFileDownloadOption[];
    },
  });
  const languages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (data && document.activeElement === document.body)
      languages.current?.querySelector('button')?.focus();
  }, [data]);
  if (isError) return <p role="alert">{t('unavailable')}</p>;
  if (isPending) return <p role="status">{t('fetching')}</p>;
  if (!data.some(option => option.href)) return <p role="status">{t('missing')}</p>;
  return (
    <>
      <p role="status">{t('language')}</p>
      <div ref={languages} className={rowClass}>
        {data.map(
          ({ assetKey, locale, href }) =>
            href && (
              <button key={assetKey} type="button" lang={locale} onClick={() => onPrint(href)}>
                {locale === 'ko' ? '한국어' : 'English'}
              </button>
            ),
        )}
      </div>
    </>
  );
};

/** 코드와 PDF는 쿼리 키나 뮤테이션 변수에 보관하지 않고, 요청 중 창이 닫히면 수신을 멈춥니다. */
const CompanyForm = ({
  onPrint,
  onPrintState,
}: {
  onPrint: (file: Blob) => void;
  onPrintState: PrinterProps['onPrintState'];
}) => {
  const t = useTranslations('Office');
  const field = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    field.current?.focus();
    return () => request.current?.abort();
  }, []);
  const check = useMutation({
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    mutationFn: async () => {
      const code = field.current?.value.trim();
      if (!code) throw new Error('invalidCode');
      const controller = new AbortController();
      request.current = controller;
      const response = await fetch('/api/office/document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
        signal: controller.signal,
        cache: 'no-store',
      });
      if (response.status === 403) throw new Error('invalidCode');
      if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf'))
        throw new Error('unavailable');
      const file = await response.blob();
      if (!controller.signal.aborted) onPrint(file);
    },
    onError: () => {
      if (request.current?.signal.aborted) return;
      onPrintState('error');
      field.current?.focus();
      field.current?.select();
    },
  });
  return (
    <>
      {check.isError ? (
        <p role="alert">
          {t(check.error.message === 'invalidCode' ? 'invalidCode' : 'unavailable')}
        </p>
      ) : (
        <p role="status">{t(check.isPending ? 'checking' : 'codeHint')}</p>
      )}
      <form
        className={rowClass}
        onSubmit={event => {
          event.preventDefault();
          if (!check.isPending) check.mutate();
        }}
      >
        <input
          aria-label={t('companyCode')}
          aria-invalid={check.isError}
          type="password"
          autoComplete="off"
          placeholder={t('companyCode')}
          maxLength={64}
          required
          readOnly={check.isPending}
          ref={field}
          onChange={() => {
            if (!check.isError) return;
            check.reset();
            onPrintState('idle');
          }}
          className={fieldClass}
        />
        <button disabled={check.isPending} type="submit">
          {t('print')}
        </button>
      </form>
    </>
  );
};

/** 종이가 다 나온 뒤 3D 종이와 키보드에 같은 링크를 연결하고 화면을 떠나면 비공개 URL을 폐기합니다. */
const Output = ({ paper, paperRef, onPrintState }: PrinterProps & { paper: Paper }) => {
  const t = useTranslations('Office');
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    onPrintState('printing');
    const url = typeof paper === 'string' ? paper : URL.createObjectURL(paper);
    const timer = window.setTimeout(() => {
      setHref(url);
      onPrintState('ready');
    }, 1500);
    return () => {
      window.clearTimeout(timer);
      if (typeof paper !== 'string') URL.revokeObjectURL(url);
    };
  }, [onPrintState, paper]);
  useEffect(() => {
    if (href) paperRef.current?.focus();
  }, [href, paperRef]);
  return (
    <>
      <p role="status">{t(href ? 'ready' : 'printing')}</p>
      {href && (
        <a
          ref={paperRef}
          href={href}
          download={typeof paper === 'string'}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t(typeof paper === 'string' ? 'downloadPdf' : 'openPdf')}
        </a>
      )}
    </>
  );
};

const backClass = css({
  gridColumn: '1',
  gridRow: '1',
  alignSelf: 'center',
  width: '[2.75rem]',
  height: '[2.75rem]',
  mr: '1',
  fontSize: 'xl',
  cursor: 'pointer',
  borderRadius: 'full',
  '@media (hover: hover)': { _hover: { bg: 'surfaceMuted' } },
});

const rowClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2',
  '& button': { flex: '[1 1 auto]' },
});

const fieldClass = css({
  flex: '[2 1 8rem]',
  minWidth: '0',
  minHeight: '[2.75rem]',
  px: '3',
  fontSize: 'md',
  borderRadius: 'full',
  border: '[1px solid var(--colors-border-strong)]',
  color: 'text',
  backgroundColor: 'surfaceMuted',
  _placeholder: { color: 'muted' },
  '&[aria-invalid="true"]': { borderColor: 'error' },
});
