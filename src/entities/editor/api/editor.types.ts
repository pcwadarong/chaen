import type { PublishedSnapshot } from '@/entities/editor/model/build-publish-diff';
import type {
  EditorContentType,
  EditorPublicationState,
  Locale,
  PublishSettings,
  TranslationField,
} from '@/entities/editor/model/editor-types';

export type EditorSeed = {
  contentId?: string;
  contentType: EditorContentType;
  initialDraftId?: string | null;
  initialPublicationState?: EditorPublicationState;
  initialPublished: boolean;
  initialSavedAt: string | null;
  initialSettings?: PublishSettings;
  initialSlug: string;
  initialTags: string[];
  initialTranslations: Record<Locale, TranslationField>;
  /** 이미 발행된 글이면 발행본입니다. 발행 전에 바뀐 내용을 보여 줄 때 비교 기준이 됩니다. */
  publishedSnapshot?: PublishedSnapshot;
};

export type EditorDraftSummary = {
  contentId: string | null;
  contentType: EditorContentType;
  id: string;
  title: string;
  updatedAt: string;
};
