import React from 'react';

import type { PdfFileContent } from '@/entities/pdf-file/model/types';
import { MarkdownRenderer } from '@/shared/ui/markdown/markdown-renderer';
import { DeferredPdfDownloadPopover } from '@/shared/ui/pdf-download-popover/deferred-pdf-download-popover';
import { ResumeMode } from '@/views/resume/ui/resume-mode';
import { PageHeader, PageSection } from '@/widgets/page-shell/ui/page-shell';

export type ResumePageProps = {
  content: PdfFileContent;
  downloadLabel: string;
  unavailableLabel: string;
};

/** 제목과 다운로드, 원문을 한 번 구성하고 화면에 따라 바깥 틀만 바꿉니다. */
export const ResumePage = ({ content, downloadLabel, unavailableLabel }: ResumePageProps) => {
  const download = (
    <DeferredPdfDownloadPopover
      kind="resume"
      label={downloadLabel}
      source="resume-page"
      unavailableLabel={unavailableLabel}
    />
  );
  return (
    <ResumeMode>
      <PageHeader action={download} description={content.description} title={content.title} />
      <PageSection>
        <MarkdownRenderer locale={content.locale} markdown={content.body} />
      </PageSection>
    </ResumeMode>
  );
};
