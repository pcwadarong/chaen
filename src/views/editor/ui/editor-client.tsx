'use client';

import React, { useCallback, useRef, useState } from 'react';

import type { PublishedSnapshot } from '@/entities/editor/model/build-publish-diff';
import type { PublishActionResult } from '@/entities/editor/model/editor-types';
import { useAppRouter } from '@/shared/lib/navigation/use-app-router';
import {
  type DraftSaveResult,
  type EditorContentType,
  EditorCore,
  type EditorPublicationState,
  type EditorState,
  type Locale,
  PublishPanel,
  type PublishSettings,
  type TranslationField,
} from '@/widgets/editor';
import { createDefaultPublishSettings } from '@/widgets/editor/ui/publish/publish-panel.utils';

type EditorClientProps = {
  availableTags: {
    id: string;
    label: string;
    slug: string;
  }[];
  backHref?: string;
  contentId?: string;
  contentType: EditorContentType;
  hideAppFrameFooter?: boolean;
  initialDraftId?: string | null;
  initialPublicationState?: EditorPublicationState;
  initialPublished?: boolean;
  initialSavedAt?: string | null;
  initialSettings?: PublishSettings;
  initialSlug?: string;
  initialTags?: string[];
  initialTranslations: Record<Locale, TranslationField>;
  onDraftSave?: (
    state: EditorState,
    settings: PublishSettings,
    draftId?: string | null,
    expectedUpdatedAt?: string | null,
  ) => Promise<DraftSaveResult | void>;
  onPublishSubmit?: (
    settings: PublishSettings,
    editorState: EditorState,
    draftId?: string | null,
    expectedUpdatedAt?: string | null,
  ) => Promise<PublishActionResult | void>;
  publishedSnapshot?: PublishedSnapshot;
};

const EMPTY_TAGS: string[] = [];
const MemoizedEditorCore = React.memo(EditorCore);
const MemoizedPublishPanel = React.memo(PublishPanel);

/**
 * 관리자 article/project 편집 페이지에서 EditorCore와 PublishPanel을 연결합니다.
 */
export const EditorClient = ({
  availableTags,
  backHref,
  contentId,
  contentType,
  hideAppFrameFooter = false,
  initialDraftId = null,
  initialPublicationState = 'draft',
  initialPublished = false,
  initialSavedAt = null,
  initialSettings,
  initialSlug = '',
  initialTags = EMPTY_TAGS,
  initialTranslations,
  onDraftSave,
  onPublishSubmit,
  publishedSnapshot,
}: EditorClientProps) => {
  const router = useAppRouter();
  const [isPublishPanelOpen, setIsPublishPanelOpen] = useState(false);
  // 저장이 겹치면 두 번째 저장이 첫 저장의 결과(draftId·savedAt)를 봐야 해서 state 가 아니라 ref 로 든다
  const draftIdRef = useRef<string | null>(initialDraftId);
  // draft 가 없을 때의 initialSavedAt 은 본문 테이블 시각이라 draft 비교에 쓰지 않는다
  const draftSavedAtRef = useRef<string | null>(initialDraftId ? initialSavedAt : null);
  // 직접 저장 직후 자동 저장이 돌면 둘 다 같은 옛 savedAt 을 들고 가 뒤엣것이 가짜 충돌로 거절됐다. 한 창 안의 저장·발행은 차례로 돈다
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  /**
   * 한 창 안의 저장·발행을 앞 작업이 끝난 뒤에 차례로 실행합니다. 앞 작업이 실패해도 다음 작업은 돕니다.
   */
  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = saveQueueRef.current.then(task, task);
    saveQueueRef.current = run.catch(() => undefined);
    return run;
  }, []);
  const [editorState, setEditorState] = useState<EditorState>(() => ({
    dirty: false,
    slug: initialSlug,
    tags: initialTags,
    translations: initialTranslations,
  }));
  const [publishSettings, setPublishSettings] = useState<PublishSettings>(() =>
    createDefaultPublishSettings({
      contentType,
      initialSettings,
      slug: initialSlug,
    }),
  );

  /**
   * EditorCore의 단일 인자 callback 계약을 draftId 추적 가능한 형태로 감쌉니다.
   */
  const handleDraftSave = useCallback(
    async (state: EditorState) => {
      if (!onDraftSave) {
        return undefined;
      }

      return enqueue(async () => {
        const result = await onDraftSave(
          state,
          publishSettings,
          draftIdRef.current,
          draftSavedAtRef.current,
        );

        if (result?.draftId) {
          draftIdRef.current = result.draftId;
          draftSavedAtRef.current = result.savedAt ?? null;
        }

        return result;
      });
    },
    [enqueue, onDraftSave, publishSettings],
  );

  /**
   * EditorCore에서 현재 snapshot을 받아 발행 패널을 엽니다.
   */
  const handleOpenPublishPanel = useCallback((state: EditorState) => {
    setEditorState(state);
    setIsPublishPanelOpen(true);
  }, []);

  /**
   * 발행 패널을 닫습니다.
   */
  const handleClosePublishPanel = useCallback(() => {
    setIsPublishPanelOpen(false);
  }, []);

  /**
   * 발행 패널에서 편집한 설정을 로컬 상태에 반영합니다.
   */
  const handleSettingsChange = useCallback((settings: PublishSettings) => {
    setPublishSettings(settings);
  }, []);

  /**
   * 발행 패널 제출 시 server action 또는 로컬 상태를 갱신합니다.
   */
  const handlePublishSubmit = useCallback(
    async (settings: PublishSettings) => {
      setPublishSettings(settings);

      if (onPublishSubmit) {
        const result = await enqueue(() =>
          onPublishSubmit(settings, editorState, draftIdRef.current, draftSavedAtRef.current),
        );

        if (result?.redirectPath) {
          router.push(result.redirectPath);
        }
      }
    },
    [editorState, enqueue, onPublishSubmit, router],
  );

  return (
    <>
      <MemoizedEditorCore
        availableTags={availableTags}
        backHref={backHref}
        contentId={contentId}
        contentType={contentType}
        hideAppFrameFooter={hideAppFrameFooter}
        initialPublished={initialPublished}
        initialSavedAt={initialSavedAt}
        initialSlug={initialSlug}
        initialTags={initialTags}
        initialTranslations={initialTranslations}
        onDraftSave={handleDraftSave}
        onOpenPublishPanel={handleOpenPublishPanel}
      />
      <MemoizedPublishPanel
        contentId={contentId}
        contentType={contentType}
        editorState={editorState}
        initialSettings={publishSettings}
        isOpen={isPublishPanelOpen}
        isPublished={initialPublished}
        publicationState={initialPublicationState}
        onClose={handleClosePublishPanel}
        onSettingsChange={handleSettingsChange}
        onSubmit={handlePublishSubmit}
        publishedSnapshot={publishedSnapshot}
      />
    </>
  );
};
