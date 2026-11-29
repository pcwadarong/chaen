'use client';

import React, { useEffect, useState } from 'react';
import { css } from 'styled-system/css';

import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';
import type { GalleryArtworkText, GalleryState } from '@/entities/gallery/model/schema';
import {
  setHallEnabled,
  updateArtworks,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { useAdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';
import { useArtworkUpload } from '@/features/manage-gallery/model/use-artwork-upload';
import { getArtworkLabel } from '@/widgets/admin-gallery/model/get-artwork-label';
import { GALLERY_HALL_LABELS } from '@/widgets/admin-gallery/model/hall-labels';
import { AdminGalleryArtworkCard } from '@/widgets/admin-gallery/ui/admin-gallery-artwork-card';
import { AdminGalleryTickets } from '@/widgets/admin-gallery/ui/admin-gallery-tickets';
import { ArtworkUploadArea } from '@/widgets/admin-gallery/ui/artwork-upload-area';
import { PendingButton } from '@/widgets/admin-gallery/ui/pending-button';

const SAVE_ALL_KEY = 'artworks';

/**
 * 갤러리 코드, 관 켜기/끄기, 작품을 관리하는 패널입니다.
 */
export const AdminGalleryPanel = ({ initialState }: { initialState: GalleryState }) => {
  const gallery = useAdminGallery(initialState);
  const { notice, pending, run, setNotice, state } = gallery;
  const upload = useArtworkUpload(gallery);
  const [drafts, setDrafts] = useState<Record<string, GalleryArtworkText>>({});
  const dirtyIds = state.artworks.map(({ id }) => id).filter(id => drafts[id]);
  const hasUnfinishedWork = dirtyIds.length > 0 || upload.queue.length > 0;

  useEffect(() => {
    if (!hasUnfinishedWork) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnfinishedWork]);

  /**
   * 고친 작품을 한 번에 저장합니다. 저장하는 동안 더 고친 작품은 고친 상태로 남깁니다.
   */
  const save = async (key: string, ids: string[]) => {
    const sentDrafts = drafts;
    const isSaved = await run(
      key,
      () => updateArtworks(ids.map(id => ({ id, text: sentDrafts[id] }))),
      `${ids.length}점의 설명을 저장했습니다.`,
    );
    if (!isSaved) return;

    setDrafts(previous =>
      Object.fromEntries(
        Object.entries(previous).filter(
          ([id, draft]) => !ids.includes(id) || draft !== sentDrafts[id],
        ),
      ),
    );
  };

  return (
    <div className={panelClass}>
      <AdminGalleryTickets onNotice={setNotice} onRun={run} pending={pending} state={state} />
      {GALLERY_HALL_IDS.map(hallId => {
        const { enabled } = state.halls[hallId];

        return (
          <section aria-label={GALLERY_HALL_LABELS[hallId]} className={sectionClass} key={hallId}>
            <header className={headerClass}>
              <h2 className={headingClass}>{GALLERY_HALL_LABELS[hallId]}</h2>
              <PendingButton
                actionKey={`hall:${hallId}`}
                onClick={() =>
                  run(
                    `hall:${hallId}`,
                    () => setHallEnabled({ enabled: !enabled, hallId }),
                    enabled ? '관을 닫았습니다.' : '관을 열었습니다.',
                  )
                }
                pending={pending}
                size="sm"
              >
                {enabled ? '관 닫기' : '관 열기'}
              </PendingButton>
            </header>
            <p className={metaClass}>
              {enabled ? '코드가 있는 사람만 볼 수 있어요.' : '닫혀 있어요. 코드가 있어도 못 봐요.'}
            </p>
            <ArtworkUploadArea
              onAdd={files => upload.add(files, hallId)}
              onDismiss={() => upload.dismiss(hallId)}
              onRetry={() => upload.retry(hallId)}
              pending={pending}
              queue={upload.queue.filter(item => item.hallId === hallId)}
            />
            <div className={gridClass}>
              {state.artworks
                .filter(artwork => artwork.hallId === hallId)
                .map(artwork => (
                  <AdminGalleryArtworkCard
                    artwork={artwork}
                    draft={drafts[artwork.id]}
                    key={artwork.id}
                    label={getArtworkLabel(state.artworks, artwork)}
                    onChange={text => setDrafts(previous => ({ ...previous, [artwork.id]: text }))}
                    onRun={run}
                    onSave={key => void save(key, [artwork.id])}
                    pending={pending}
                  />
                ))}
            </div>
          </section>
        );
      })}
      <div className={barClass}>
        <p className={noticeClass} role="status">
          {notice}
        </p>
        {dirtyIds.length > 0 ? (
          <PendingButton
            actionKey={SAVE_ALL_KEY}
            onClick={() => void save(SAVE_ALL_KEY, dirtyIds)}
            pending={pending}
            tone="black"
          >
            {`고친 ${dirtyIds.length}점 모두 저장`}
          </PendingButton>
        ) : null}
      </div>
    </div>
  );
};

const panelClass = css({ display: 'grid', gap: '10', pb: '20' });

const sectionClass = css({ display: 'grid', gap: '3' });

const headerClass = css({ display: 'flex', alignItems: 'center', gap: '3' });

const headingClass = css({ fontSize: 'xl', fontWeight: 'bold' });

const metaClass = css({ color: 'muted', fontSize: 'sm' });

const gridClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(min(100%, 18rem), 1fr))]',
  gap: '4',
});

const barClass = css({
  position: 'fixed',
  bottom: '4',
  right: '4',
  zIndex: '20',
  maxWidth: '[calc(100vw - 2rem)]',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '3',
});

const noticeClass = css({
  px: '4',
  py: '2',
  borderRadius: 'lg',
  background: 'primarySubtle',
  color: 'text',
  overflowWrap: 'anywhere',
  _empty: { display: 'none' },
});
