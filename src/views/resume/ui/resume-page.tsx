import React from 'react';

import type { PdfFileContent, PdfFileKind } from '@/entities/pdf-file/model/types';
import { DocumentDownloads } from '@/features/document-access/ui/document-downloads';
import { MarkdownRenderer } from '@/shared/ui/markdown/markdown-renderer';
import { ResumeMode } from '@/views/resume/ui/resume-mode';
import { PageHeader, PageSection } from '@/widgets/page-shell/ui/page-shell';

export type ResumePageProps = {
  content: PdfFileContent;
  /** 받기 버튼에 적을 말입니다. 받을 수 있는 사람에게만 보입니다. */
  downloadLabels: Record<PdfFileKind, string>;
};

/** 제목과 다운로드, 원문을 한 번 구성하고 화면에 따라 바깥 틀만 바꿉니다. */
export const ResumePage = ({ content, downloadLabels }: ResumePageProps) => (
  <ResumeMode>
    <PageHeader
      action={<DocumentDownloads labels={downloadLabels} source="resume-page" />}
      description={content.description}
      title={content.title}
    />
    <PageSection>
      <MarkdownRenderer locale={content.locale} markdown={content.body} />
    </PageSection>
  </ResumeMode>
);
