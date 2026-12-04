import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import React from 'react';

import {
  publishEditorContentAction,
  saveEditorDraftAction,
} from '@/entities/editor/api/editor-actions';
import { getEditorSeed } from '@/entities/editor/api/editor-read';
import { getAllTechStacks } from '@/entities/tech-stack/api/query-tech-stacks';
import { mapTechStacksToAvailableTags } from '@/entities/tech-stack/model/map-tech-stacks-to-available-tags';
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
 * 관리자 project 편집 페이지입니다.
 */
const AdminProjectEditRoute = async ({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) => {
  const { id } = await params;

  await requireAdmin();

  const [availableTags, seed] = await Promise.all([
    getAllTechStacks()
      .catch(() => [])
      .then(mapTechStacksToAvailableTags),
    getEditorSeed({
      contentId: id,
      contentType: 'project',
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
      contentType: 'project',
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
      contentType: 'project',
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

export default AdminProjectEditRoute;
