import React from 'react';
import { css } from 'styled-system/css';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { actionButtonClass } from '@/shared/ui/action-button/action-button';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { EditIcon } from '@/shared/ui/icons/app-icons';
import { LinkPendingIcon } from '@/shared/ui/link-pending/link-pending';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { AdminConsolePage } from '@/widgets/admin-console';
import { type DeleteDraft, DraftList, useDraftList } from '@/widgets/admin-drafts';
import type { AdminPdfUploadItem } from '@/widgets/admin-pdf-upload';
import { AdminPdfUploadPanel } from '@/widgets/admin-pdf-upload';

type AdminResumePageProps = {
  /** 이력서의 임시저장입니다. */
  drafts: EditorDraftSummary[];
  onDeleteDraft?: DeleteDraft;
  pdfUploadItems: AdminPdfUploadItem[];
};

/**
 * 관리자 resume 작업 허브를 렌더링합니다.
 * 본문 편집과 이력서의 임시저장, PDF 파일을 한 화면에 모읍니다.
 */
export const AdminResumePage = ({
  drafts,
  onDeleteDraft,
  pdfUploadItems,
}: AdminResumePageProps) => {
  const { closeToast, deleteDraft, draftItems, pendingDraftId, toastItems } = useDraftList(
    drafts,
    onDeleteDraft,
  );

  return (
    <AdminConsolePage
      action={
        <AppLink className={actionButtonClass({ tone: 'primary' })} href="/admin/resume/edit">
          <LinkPendingIcon href="/admin/resume/edit">
            <EditIcon aria-hidden color="current" />
          </LinkPendingIcon>
          이력서 편집
        </AppLink>
      }
      title="Resume"
    >
      {draftItems.length > 0 ? (
        <section aria-labelledby="resume-drafts-title" className={sectionClass}>
          <h2 className={sectionTitleClass} id="resume-drafts-title">
            쓰다 만 이력서
          </h2>
          <DraftList items={draftItems} onDelete={deleteDraft} pendingDraftId={pendingDraftId} />
        </section>
      ) : null}
      <AdminPdfUploadPanel initialItems={pdfUploadItems} />
      <ToastViewport closeLabel="알림 닫기" items={toastItems} onClose={closeToast} />
    </AdminConsolePage>
  );
};

const sectionClass = css({ display: 'grid', gap: '3' });

const sectionTitleClass = css({
  m: '0',
  fontSize: 'md',
  fontWeight: 'semibold',
  lineHeight: 'tight',
});
