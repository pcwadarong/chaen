import React, { useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { CodeButton } from '@/features/gallery-ticket/ui/code-button';
import { CodeDialog } from '@/features/gallery-ticket/ui/code-dialog';
import { CodeForm } from '@/features/gallery-ticket/ui/code-form';
import { loadDocument } from '@/shared/lib/dom/load-document';

/** 글로 보는 갤러리에서 코드를 받습니다. 코드가 맞으면 3D가 아니라 글 화면으로 이동합니다. */
export const GalleryCodeEntry = ({ className }: { className?: string }) => {
  const t = useTranslations('Access');
  const input = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <CodeButton className={className} onClick={() => setIsOpen(true)}>
        {t('openArtworks')}
      </CodeButton>
      {isOpen ? (
        <CodeDialog
          initialFocusRef={input}
          onClose={() => setIsOpen(false)}
          title={t('openArtworks')}
        >
          <CodeForm
            inputRef={input}
            onAccept={path => {
              loadDocument(`${path}?reading=1`);

              return null;
            }}
          />
        </CodeDialog>
      ) : null}
    </>
  );
};
