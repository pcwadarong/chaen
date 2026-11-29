'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { GalleryArtworkText, GalleryState } from '@/entities/gallery/model/schema';
import { savePhotos, updateArtworks } from '@/features/manage-gallery/api/manage-gallery-actions';
import type { AdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';
import { createWorks, type GalleryWork, toPhotos } from '@/features/manage-gallery/model/works';

export type DraftStatus = 'dirty' | 'failed' | 'saved' | 'saving';

type Drafts = Readonly<Record<string, GalleryArtworkText>>;

const AUTOSAVE_MS = 800;

/**
 * 고친 설명을 잠시 뒤 저절로 저장합니다.
 * 저장하는 동안 더 고친 내용은 남겨두었다가 다음에 저장하고, 실패하면 고친 내용을 잃지 않습니다.
 */
export const useWorkDrafts = (
  works: readonly GalleryWork[],
  { photoFiles, run }: Pick<AdminGallery, 'photoFiles' | 'run'>,
) => {
  const [drafts, setDrafts] = useState<Drafts>({});
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const draftsRef = useRef(drafts);
  const isSavingRef = useRef(false);
  const worksRef = useRef(works);
  const photoFilesRef = useRef(photoFiles);

  useEffect(() => {
    worksRef.current = works;
    photoFilesRef.current = photoFiles;
  }, [photoFiles, works]);

  /**
   * 고친 내용을 바꾸고, 저장에서 바로 읽을 수 있게 최신 값을 들고 있습니다.
   */
  const commit = useCallback((next: Drafts) => {
    draftsRef.current = next;
    setDrafts(next);
  }, []);

  const flush = useCallback(async () => {
    const sent = draftsRef.current;
    if (isSavingRef.current || Object.keys(sent).length === 0) return;

    isSavingRef.current = true;
    setIsSaving(true);
    setHasFailed(false);

    const hallById = new Map(worksRef.current.map(({ hallId, id }) => [id, hallId]));
    const artworkIds = Object.keys(sent).filter(id => (hallById.get(id) ?? 'photo') !== 'photo');
    const hasPhotos = Object.keys(sent).some(id => hallById.get(id) === 'photo');
    const results = await Promise.all([
      artworkIds.length === 0 ||
        run('autosave', () => updateArtworks(artworkIds.map(id => ({ id, text: sent[id] })))),
      // 앞선 저장이 순서나 메인 여부를 바꿨을 수 있어, 저장 직전의 상태에서 사진 목록을 다시 만듭니다.
      !hasPhotos ||
        run('autosave', (state: GalleryState) =>
          savePhotos(toPhotos(createWorks(state, photoFilesRef.current), sent)),
        ),
    ]);

    if (results.every(Boolean)) {
      commit(
        Object.fromEntries(
          Object.entries(draftsRef.current).filter(([id, draft]) => draft !== sent[id]),
        ),
      );
    } else setHasFailed(true);

    isSavingRef.current = false;
    setIsSaving(false);
  }, [commit, run]);

  const hasDrafts = Object.keys(drafts).length > 0;

  useEffect(() => {
    if (!hasDrafts || isSaving || hasFailed) return;

    const timeoutId = window.setTimeout(() => void flush(), AUTOSAVE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [drafts, flush, hasDrafts, hasFailed, isSaving]);

  useEffect(() => {
    if (!hasDrafts) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasDrafts]);

  const status: DraftStatus = isSaving
    ? 'saving'
    : hasFailed
      ? 'failed'
      : hasDrafts
        ? 'dirty'
        : 'saved';

  return useMemo(
    () => ({
      discard: (ids: readonly string[]) =>
        commit(
          Object.fromEntries(Object.entries(draftsRef.current).filter(([id]) => !ids.includes(id))),
        ),
      drafts,
      edit: (id: string, text: GalleryArtworkText) => {
        setHasFailed(false);
        commit({ ...draftsRef.current, [id]: text });
      },
      flush,
      status,
    }),
    [commit, drafts, flush, status],
  );
};

export type WorkDrafts = ReturnType<typeof useWorkDrafts>;
