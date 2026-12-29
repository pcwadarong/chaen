import React from 'react';

import type { PdfFileContent } from '@/entities/pdf-file/model/types';
import { MarkdownRenderer } from '@/shared/ui/markdown/markdown-renderer';
import { DeferredPdfDownloadPopover } from '@/shared/ui/pdf-download-popover/deferred-pdf-download-popover';
import { ResumeMode } from '@/views/resume/ui/resume-mode';
import { PageHeader, PageSection, PageShell } from '@/widgets/page-shell/ui/page-shell';

export type ResumePageProps = {
  content: PdfFileContent;
  downloadLabel: string;
  unavailableLabel: string;
};

/** 같은 마크다운 본문을 사무실과 일반 페이지에서 공유하고 다운로드는 일반 페이지에서만 제공합니다. */
export const ResumePage = ({ content, downloadLabel, unavailableLabel }: ResumePageProps) => {
  const body = (
    <PageSection>
      <MarkdownRenderer locale={content.locale} markdown={content.body} />
    </PageSection>
  );
  const download = (
    <DeferredPdfDownloadPopover
      kind="resume"
      label={downloadLabel}
      source="resume-page"
      unavailableLabel={unavailableLabel}
    />
  );
  const page = (
    <PageShell width="compact">
      <PageHeader action={download} description={content.description} title={content.title} />
      {body}
    </PageShell>
  );
  const document = (
    <>
      <PageHeader description={content.description} title={content.title} />
      {body}
    </>
  );

  return <ResumeMode resume={document}>{page}</ResumeMode>;
};
