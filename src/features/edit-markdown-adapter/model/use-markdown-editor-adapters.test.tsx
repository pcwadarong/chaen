import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React, { type ReactNode } from 'react';

import koMessages from '@/../messages/ko.json';
import { uploadEditorFile } from '@/entities/editor/api/upload-editor-file';
import { uploadEditorImage } from '@/entities/editor/api/upload-editor-image';
import { uploadEditorVideo } from '@/entities/editor/api/upload-editor-video';
import { resolveMarkdownAttachmentHref } from '@/features/edit-markdown-adapter/model/resolve-markdown-attachment-href';
import { useMarkdownEditorAdapters } from '@/features/edit-markdown-adapter/model/use-markdown-editor-adapters';

const queryClient = new QueryClient();

const wrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="ko" messages={koMessages}>
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  </NextIntlClientProvider>
);

describe('useMarkdownEditorAdapters', () => {
  it('chaeditor가 요구하는 업로드와 첨부 주소 함수를 이 앱의 구현으로 연결한다', () => {
    const { result } = renderHook(() => useMarkdownEditorAdapters(), { wrapper });

    expect(result.current).toMatchObject({
      resolveAttachmentHref: resolveMarkdownAttachmentHref,
      uploadFile: uploadEditorFile,
      uploadImage: uploadEditorImage,
      uploadVideo: uploadEditorVideo,
    });
    expect(result.current.imageViewerLabels?.closeAriaLabel).toBe(
      koMessages.ImageViewer.closeAriaLabel,
    );
  });

  it('다시 그려도 같은 객체를 돌려줘 미리보기를 처음부터 다시 만들지 않는다', () => {
    const { result, rerender } = renderHook(() => useMarkdownEditorAdapters(), { wrapper });
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });
});
