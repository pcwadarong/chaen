'use client';

import React from 'react';
import { css } from 'styled-system/css';

import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryArtwork, GalleryState } from '@/entities/gallery/model/schema';
import { setHallEnabled } from '@/features/manage-gallery/api/manage-gallery-actions';
import { Button } from '@/shared/ui/button/button';
import { getArtworkLabel } from '@/widgets/admin-gallery/model/get-artwork-label';
import { GALLERY_HALL_LABELS } from '@/widgets/admin-gallery/model/hall-labels';
import { prepareArtworkFiles } from '@/widgets/admin-gallery/model/prepare-artwork-files';
import { useAdminGallery } from '@/widgets/admin-gallery/model/use-admin-gallery';
import { AdminGalleryArtworkCard } from '@/widgets/admin-gallery/ui/admin-gallery-artwork-card';
import { AdminGalleryTickets } from '@/widgets/admin-gallery/ui/admin-gallery-tickets';

/**
 * 원본 파일을 변환해 올리고 저장된 작품을 돌려받습니다.
 */
const uploadArtwork = async (file: File, hallId: GalleryHallId): Promise<GalleryArtwork> => {
  const { full, height, wall, width } = await prepareArtworkFiles(file);
  const formData = new FormData();
  formData.set('full', full);
  formData.set('hallId', hallId);
  formData.set('height', String(height));
  formData.set('wall', wall);
  formData.set('width', String(width));

  const response = await fetch('/api/gallery/artworks', { body: formData, method: 'POST' });
  if (!response.ok) throw new Error('업로드하지 못했습니다.');

  return ((await response.json()) as { artwork: GalleryArtwork }).artwork;
};

/**
 * 갤러리 코드, 관 켜기/끄기, 작품을 관리하는 패널입니다.
 */
export const AdminGalleryPanel = ({ initialState }: { initialState: GalleryState }) => {
  const { isPending, notice, run, setIsPending, setNotice, setState, state } =
    useAdminGallery(initialState);

  /**
   * 고른 파일을 순서대로 올립니다.
   */
  const handleUpload = async (input: HTMLInputElement, hallId: GalleryHallId) => {
    const files = Array.from(input.files ?? []);
    const failedNames: string[] = [];
    setIsPending(true);

    for (const [index, file] of files.entries()) {
      setNotice(`${index + 1} / ${files.length} 올리는 중입니다.`);

      try {
        const artwork = await uploadArtwork(file, hallId);
        setState(previous => ({ ...previous, artworks: [...previous.artworks, artwork] }));
      } catch {
        failedNames.push(file.name);
      }
    }

    input.value = '';
    setIsPending(false);
    setNotice(
      failedNames.length > 0
        ? `올리지 못한 파일: ${failedNames.join(', ')}`
        : `${files.length}점을 올렸습니다.`,
    );
  };

  return (
    <div className={panelClass}>
      <p className={noticeClass} role="status">
        {notice}
      </p>
      <AdminGalleryTickets isPending={isPending} onNotice={setNotice} onRun={run} state={state} />
      {GALLERY_HALL_IDS.map(hallId => {
        const { enabled } = state.halls[hallId];

        return (
          <section aria-label={GALLERY_HALL_LABELS[hallId]} className={sectionClass} key={hallId}>
            <header className={headerClass}>
              <h2 className={headingClass}>{GALLERY_HALL_LABELS[hallId]}</h2>
              <Button
                disabled={isPending}
                onClick={() =>
                  run(
                    () => setHallEnabled({ enabled: !enabled, hallId }),
                    enabled ? '관을 닫았습니다.' : '관을 열었습니다.',
                  )
                }
                size="sm"
              >
                {enabled ? '관 닫기' : '관 열기'}
              </Button>
            </header>
            <p className={metaClass}>
              {enabled ? '코드가 있는 사람만 볼 수 있어요.' : '닫혀 있어요. 코드가 있어도 못 봐요.'}
            </p>
            <label className={uploadClass}>
              작품 올리기 (PNG, JPG, WebP, 여러 장 가능)
              <input
                accept="image/png,image/jpeg,image/webp"
                disabled={isPending}
                multiple
                onChange={event => void handleUpload(event.currentTarget, hallId)}
                type="file"
              />
            </label>
            <div className={gridClass}>
              {state.artworks
                .filter(artwork => artwork.hallId === hallId)
                .map(artwork => (
                  <AdminGalleryArtworkCard
                    artwork={artwork}
                    isPending={isPending}
                    key={artwork.id}
                    label={getArtworkLabel(state.artworks, artwork)}
                    onRun={run}
                  />
                ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

const panelClass = css({ display: 'grid', gap: '10' });

const noticeClass = css({
  position: 'fixed',
  bottom: '4',
  right: '4',
  zIndex: '20',
  maxWidth: 'md',
  px: '4',
  py: '2',
  borderRadius: 'lg',
  background: 'primarySubtle',
  color: 'text',
  overflowWrap: 'anywhere',
  _empty: { visibility: 'hidden' },
});

const sectionClass = css({ display: 'grid', gap: '3' });

const headerClass = css({ display: 'flex', alignItems: 'center', gap: '3' });

const headingClass = css({ fontSize: 'xl', fontWeight: 'bold' });

const metaClass = css({ color: 'muted', fontSize: 'sm' });

const uploadClass = css({ display: 'grid', gap: '2', fontSize: 'sm' });

const gridClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(min(100%, 18rem), 1fr))]',
  gap: '4',
});
