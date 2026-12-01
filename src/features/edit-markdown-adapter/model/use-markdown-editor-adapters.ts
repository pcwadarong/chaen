import { useQueryClient } from '@tanstack/react-query';
import type { MarkdownEditorHostAdapters } from 'chaeditor/react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { uploadEditorFileAdapter } from '@/features/edit-markdown-adapter/api/upload-editor-file-adapter';
import { uploadEditorImageAdapter } from '@/features/edit-markdown-adapter/api/upload-editor-image-adapter';
import { uploadEditorVideoAdapter } from '@/features/edit-markdown-adapter/api/upload-editor-video-adapter';
import { createCachedFetchLinkPreviewMeta } from '@/features/edit-markdown-adapter/model/fetch-link-preview-meta';
import { resolveMarkdownAttachmentHref } from '@/features/edit-markdown-adapter/model/resolve-markdown-attachment-href';

/**
 * chaeditor가 호출할 업로드·링크 미리보기·첨부 주소·이미지 뷰어 문구를 이 앱의 구현으로 묶습니다.
 *
 * @returns `MarkdownEditor`의 `adapters`에 그대로 넘길 값을 반환합니다.
 */
export const useMarkdownEditorAdapters = (): MarkdownEditorHostAdapters => {
  const queryClient = useQueryClient();
  const t = useTranslations('ImageViewer');

  return useMemo(
    () => ({
      fetchLinkPreviewMeta: createCachedFetchLinkPreviewMeta(queryClient),
      imageViewerLabels: {
        actionBarAriaLabel: t('actionBarAriaLabel'),
        closeAriaLabel: t('closeAriaLabel'),
        fitToScreenAriaLabel: t('fitToScreenAriaLabel'),
        imageViewerAriaLabel: t('imageViewerAriaLabel'),
        locateSourceAriaLabel: t('locateSourceAriaLabel'),
        nextAriaLabel: t('nextAriaLabel'),
        openAriaLabel: t('openAriaLabel'),
        previousAriaLabel: t('previousAriaLabel'),
        selectForFrameAriaLabel: t('selectForFrameAriaLabel'),
        selectForFrameLabel: t('selectForFrameLabel'),
        thumbnailListAriaLabel: t('thumbnailListAriaLabel'),
        zoomInAriaLabel: t('zoomInAriaLabel'),
        zoomOutAriaLabel: t('zoomOutAriaLabel'),
      },
      resolveAttachmentHref: resolveMarkdownAttachmentHref,
      uploadFile: uploadEditorFileAdapter,
      uploadImage: uploadEditorImageAdapter,
      uploadVideo: uploadEditorVideoAdapter,
    }),
    [queryClient, t],
  );
};
