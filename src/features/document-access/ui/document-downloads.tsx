import React, { useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { PdfFileDownloadSource, PdfFileKind } from '@/entities/pdf-file/model/types';
import { useDocuments } from '@/features/document-access/model/use-documents';
import { DocumentDialog } from '@/features/document-access/ui/document-dialog';
import { CodeButton } from '@/features/gallery-ticket/ui/code-button';
import { LOCALE_CODE_LABELS } from '@/shared/lib/i18n/locale-code-labels';
import { Button } from '@/shared/ui/button/button';
import { FileIcon } from '@/shared/ui/icons/app-icons';

type DocumentDownloadsProps = {
  /** 문서마다 버튼에 적을 말입니다. */
  labels: Record<PdfFileKind, string>;
  source: PdfFileDownloadSource;
};

/**
 * 이력서와 포트폴리오를 받는 자리입니다. 받을 수 있는 사람에게는 받기 버튼을, 나머지에게는 코드 버튼을 보여줍니다.
 * 페이지의 HTML은 모두에게 같으므로 권한은 브라우저에서 묻습니다.
 */
export const DocumentDownloads = ({ labels, source }: DocumentDownloadsProps) => {
  const t = useTranslations('Access');
  const { documents, isPending } = useDocuments(source);
  const [isOpen, setIsOpen] = useState(false);
  const wasOpen = useRef(false);
  const row = useRef<HTMLDivElement>(null);

  // 코드가 맞으면 창을 연 코드 버튼이 사라져, 창을 닫을 때 초점이 돌아올 곳을 대신 정합니다.
  useEffect(() => {
    if (wasOpen.current && !isOpen) row.current?.querySelector<HTMLElement>('a')?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  return (
    <div className={rowClass} data-checking={isPending || undefined} ref={row}>
      {documents.length === 0 ? (
        <CodeButton onClick={() => setIsOpen(true)}>{t('openPdf')}</CodeButton>
      ) : null}
      {documents.flatMap(({ files, kind }) =>
        files.map(({ fileName, href, locale }) => (
          <Button asChild key={href}>
            <a download={fileName} href={href}>
              <span className={labelClass}>
                <FileIcon aria-hidden color="muted" size="md" />
                {labels[kind]}
                {/* 같은 문서가 두 언어로 있을 때만 구분합니다. */}
                {locale && files.length > 1 ? ` ${LOCALE_CODE_LABELS[locale]}` : null}
              </span>
            </a>
          </Button>
        )),
      )}
      {isOpen ? <DocumentDialog onClose={() => setIsOpen(false)} source={source} /> : null}
    </div>
  );
};

const rowClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  gap: '2',
  // 확인이 끝나 버튼이 나타날 때 제목 줄이 밀리지 않게 자리는 남깁니다.
  '&[data-checking]': { visibility: 'hidden' },
});

const labelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2',
  fontSize: 'sm',
  fontWeight: 'medium',
});
