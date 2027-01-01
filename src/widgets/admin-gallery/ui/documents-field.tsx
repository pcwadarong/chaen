import React, { useRef } from 'react';
import { css } from 'styled-system/css';

import type { TicketDocuments } from '@/entities/gallery/model/schema';
import type { TicketFiles } from '@/features/manage-gallery/model/attach-ticket-files';
import { Button } from '@/shared/ui/button/button';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { hallClass, hallHeadClass, pushClass } from '@/widgets/admin-gallery/ui/field-styles';

type DocumentKind = keyof TicketDocuments;

type DocumentsFieldProps = {
  /** `null`이면 문서를 주지 않는 코드입니다. */
  documents: TicketDocuments | null;
  /** 골랐지만 아직 올리지 않은 파일입니다. */
  files: TicketFiles;
  onChange: (documents: TicketDocuments | null, files: TicketFiles) => void;
};

const DEFAULT_DOCUMENTS: TicketDocuments = { portfolio: null, resume: null };
const DOCUMENT_LABELS: [DocumentKind, string][] = [
  ['resume', '이력서'],
  ['portfolio', '포트폴리오'],
];

/**
 * 코드로 이력서와 포트폴리오를 받게 할지 정합니다. 파일을 붙이면 기본 파일 대신 그 파일이 나갑니다.
 */
export const DocumentsField = ({ documents, files, onChange }: DocumentsFieldProps) => {
  const inputs = useRef<Partial<Record<DocumentKind, HTMLInputElement | null>>>({});

  return (
    <section aria-label="이력서와 포트폴리오" className={hallClass}>
      <header className={hallHeadClass}>
        <b>이력서와 포트폴리오</b>
        <span className={pushClass}>
          <LockSwitch
            isOpen={documents !== null}
            label="이력서와 포트폴리오 받기"
            onChange={isOpen => onChange(isOpen ? DEFAULT_DOCUMENTS : null, {})}
          />
        </span>
      </header>
      {documents ? (
        <ul className={listClass}>
          {DOCUMENT_LABELS.map(([kind, label]) => {
            const fileName = files[kind]?.name ?? documents[kind]?.name;

            return (
              <li className={rowClass} key={kind}>
                <span>{label}</span>
                <span className={nameClass} title={fileName}>
                  {fileName ?? '기본 파일'}
                </span>
                <input
                  accept="application/pdf"
                  aria-label={`${label} PDF 첨부`}
                  hidden
                  onChange={event => {
                    const file = event.target.files?.[0];
                    // 같은 파일을 다시 골라도 바뀐 것으로 알리게 비워 둡니다.
                    event.target.value = '';
                    if (file) onChange(documents, { ...files, [kind]: file });
                  }}
                  ref={element => {
                    inputs.current[kind] = element;
                  }}
                  type="file"
                />
                {fileName ? (
                  <Button
                    aria-label={`${label} 기본 파일로 되돌리기`}
                    onClick={() => {
                      const { [kind]: _removed, ...rest } = files;
                      onChange({ ...documents, [kind]: null }, rest);
                    }}
                    size="xs"
                    variant="ghost"
                  >
                    빼기
                  </Button>
                ) : null}
                <Button
                  aria-label={`${label} 파일 ${fileName ? '바꾸기' : '첨부'}`}
                  onClick={() => inputs.current[kind]?.click()}
                  size="xs"
                >
                  {fileName ? '바꾸기' : '첨부'}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
};

const listClass = css({ display: 'grid', gap: '1', minWidth: '0', listStyle: 'none' });

const rowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  minWidth: '0',
  minHeight: '11',
  fontSize: 'sm',
});

const nameClass = css({
  flex: '1',
  minWidth: '0',
  overflow: 'hidden',
  color: 'muted',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
