import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import React from 'react';

import {
  publishEditorContentAction,
  saveEditorDraftAction,
} from '@/entities/editor/api/editor-actions';
import { getEditorSeed } from '@/entities/editor/api/editor-read';
import { getTagOptionsByLocale } from '@/entities/tag/api/query-tags';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { EditorPage } from '@/views/editor';

export const metadata: Metadata = {
  robots: {
    follow: false,
    index: false,
  },
};

/**
 * 관리자 article 편집 페이지입니다.
 */
const AdminArticleEditRoute = async ({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) => {
  const { id } = await params;

  await requireAdmin();

  const [availableTags, seed] = await Promise.all([
    getTagOptionsByLocale('ko'),
    getEditorSeed({
      contentId: id,
      contentType: 'article',
    }),
  ]);

  if (!seed) {
    notFound();
  }

  const handleDraftSave = async (
    state: Parameters<NonNullable<React.ComponentProps<typeof EditorPage>['onDraftSave']>>[0],
    settings: Parameters<NonNullable<React.ComponentProps<typeof EditorPage>['onDraftSave']>>[1],
    draftId?: string | null,
    expectedUpdatedAt?: string | null,
  ) => {
    'use server';

    return saveEditorDraftAction({
      contentId: id,
      contentType: 'article',
      draftId,
      expectedUpdatedAt,
      settings,
      state,
    });
  };

  const handlePublishSubmit = async (
    settings: Parameters<
      NonNullable<React.ComponentProps<typeof EditorPage>['onPublishSubmit']>
    >[0],
    editorState: Parameters<
      NonNullable<React.ComponentProps<typeof EditorPage>['onPublishSubmit']>
    >[1],
    draftId?: string | null,
    expectedUpdatedAt?: string | null,
  ) => {
    'use server';

    return publishEditorContentAction({
      contentId: id,
      contentType: 'article',
      draftId,
      expectedUpdatedAt,
      editorState,
      settings,
    });
  };

  return (
    <EditorPage
      backHref={buildAdminSubPath('/content')}
      availableTags={availableTags}
      hideAppFrameFooter
      onDraftSave={handleDraftSave}
      onPublishSubmit={handlePublishSubmit}
      {...seed}
    />
  );
};

export default AdminArticleEditRoute;
