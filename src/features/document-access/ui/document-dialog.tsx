import React, { type RefObject, useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { DocumentSource } from '@/features/document-access/model/types';
import { useDocuments } from '@/features/document-access/model/use-documents';
import { CodeDialog } from '@/features/gallery-ticket/ui/code-dialog';
import { CodeForm } from '@/features/gallery-ticket/ui/code-form';
import { FileIcon } from '@/shared/ui/icons/app-icons';

const LANGUAGE_KEYS = { en: 'english', ko: 'korean' } as const;

type DocumentDialogProps = {
  /** 3D 장면 위에서는 뒤가 비치는 유리로 뜹니다. */
  isOverScene?: boolean;
  onClose: () => void;
  /** 창을 연 화면입니다. */
  source: DocumentSource;
};

/**
 * 코드를 넣으면 페이지를 옮기지 않고 그 자리에서 이력서와 포트폴리오 PDF를 주는 창입니다.
 * 이미 코드를 연 사람에게는 코드를 다시 묻지 않습니다.
 */
export const DocumentDialog = ({ isOverScene, onClose, source }: DocumentDialogProps) => {
  const t = useTranslations('Access');
  const title = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const firstFile = useRef<HTMLAnchorElement>(null);
  const { documents, isPending, refreshAccess } = useDocuments(source);
  const hasDocuments = documents.length > 0;
  // 창이 초점을 옮기는 순간에 있는 것을 고릅니다. 먼저 정해 두면 그사이 확인이 끝났을 때 제목에 남습니다.
  const [initialFocus] = useState<RefObject<HTMLElement | null>>(() => ({
    get current() {
      return firstFile.current ?? input.current ?? title.current;
    },
  }));

  // 코드 칸이 사라지고 목록이 나오면 바로 받을 수 있게 첫 파일로 초점을 옮깁니다.
  useEffect(() => {
    if (hasDocuments) firstFile.current?.focus();
  }, [hasDocuments]);

  /** 코드가 맞으면 받을 파일을 다시 묻습니다. 작품만 여는 코드는 파일이 없다고 알립니다. */
  const openDocuments = async () => {
    const { data, isError } = await refreshAccess();
    if (isError || !data) return t('documentsFailed');
    if (data.length === 0) return t('documentsMissing');

    return null;
  };

  const rows = documents.flatMap(({ files, kind }) =>
    files.map(file => ({ ...file, hasLanguages: files.length > 1, kind })),
  );

  return (
    <CodeDialog
      initialFocusRef={initialFocus}
      isOverScene={isOverScene}
      onClose={onClose}
      title={t('documentsTitle')}
      titleRef={title}
    >
      {hasDocuments ? (
        <ul className={listClass}>
          {rows.map(({ fileName, hasLanguages, href, kind, locale }, index) => (
            <li key={href}>
              <a
                className={fileClass}
                download={fileName}
                href={href}
                ref={index === 0 ? firstFile : undefined}
              >
                <FileIcon aria-hidden color="muted" size="md" />
                <span className={nameClass}>
                  {t(kind)}
                  {locale && hasLanguages ? (
                    <small className={languageClass}>{t(LANGUAGE_KEYS[locale])}</small>
                  ) : null}
                </span>
                <span className={downloadClass}>{t('download')}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <CodeForm inputRef={input} isChecking={isPending} onAccept={openDocuments} />
      )}
    </CodeDialog>
  );
};

const listClass = css({ display: 'grid', gap: '2', listStyle: 'none' });

const fileClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '3',
  minHeight: '14',
  px: '4',
  border: '[1px solid var(--colors-border)]',
  borderRadius: '2xl',
  backgroundColor: 'surface',
  transition: '[scale 120ms ease-out, background-color 150ms ease-out]',
  _active: { scale: '[0.98]' },
  '@media (hover: hover)': { _hover: { backgroundColor: 'surfaceMuted' } },
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});

const nameClass = css({
  flex: '1',
  display: 'flex',
  alignItems: 'baseline',
  gap: '2',
  minWidth: '0',
  fontWeight: 'semibold',
});

const languageClass = css({ color: 'muted', fontSize: 'sm', fontWeight: 'normal' });

const downloadClass = css({ color: 'muted', fontSize: 'sm' });
