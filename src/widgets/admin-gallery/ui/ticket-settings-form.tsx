'use client';

import React, { useState } from 'react';
import { css } from 'styled-system/css';

import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  buildGalleryImageUrl,
  type GalleryArtwork,
  type GalleryTicketSettings,
} from '@/entities/gallery/model/schema';
import type { AdminGalleryPending } from '@/features/manage-gallery/model/use-admin-gallery';
import { Input } from '@/shared/ui/input/input';
import { getArtworkLabel } from '@/widgets/admin-gallery/model/get-artwork-label';
import { GALLERY_HALL_LABELS } from '@/widgets/admin-gallery/model/hall-labels';
import { PendingButton } from '@/widgets/admin-gallery/ui/pending-button';

type TicketSettingsFormProps = {
  artworks: GalleryArtwork[];
  initialSettings: GalleryTicketSettings;
  actionKey: string;
  pending: AdminGalleryPending;
  onSubmit: (settings: GalleryTicketSettings) => void;
  submitLabel: string;
};

/**
 * 코드의 이름, 만료일, 볼 수 있는 관과 작품을 정하는 폼입니다.
 */
export const TicketSettingsForm = ({
  artworks,
  initialSettings,
  actionKey,
  pending,
  onSubmit,
  submitLabel,
}: TicketSettingsFormProps) => {
  const [settings, setSettings] = useState(initialSettings);

  /**
   * 관 하나의 범위를 바꿉니다. `undefined`는 볼 수 없음, `null`은 관 전체입니다.
   */
  const setGrant = (hallId: GalleryHallId, artworkIds: string[] | null | undefined) =>
    setSettings(previous => ({
      ...previous,
      grants: [
        ...previous.grants.filter(grant => grant.hallId !== hallId),
        ...(artworkIds === undefined ? [] : [{ artworkIds, hallId }]),
      ],
    }));

  return (
    <form
      className={formClass}
      onSubmit={event => {
        event.preventDefault();
        onSubmit(settings);
      }}
    >
      <label className={fieldClass}>
        이름 (나만 보여요)
        <Input
          maxLength={60}
          onChange={event => setSettings({ ...settings, label: event.target.value })}
          placeholder="예: 커미션 문의 A님"
          required
          value={settings.label}
        />
      </label>
      <label className={fieldClass}>
        만료일 (그날 밤까지, 비우면 무기한)
        <Input
          onChange={event => setSettings({ ...settings, expiresOn: event.target.value || null })}
          type="date"
          value={settings.expiresOn ?? ''}
        />
      </label>
      {GALLERY_HALL_IDS.map(hallId => {
        const grant = settings.grants.find(candidate => candidate.hallId === hallId);
        const hallArtworks = artworks.filter(artwork => artwork.hallId === hallId);
        const selectedIds = grant?.artworkIds;

        return (
          <fieldset className={fieldsetClass} key={hallId}>
            <legend className={legendClass}>{GALLERY_HALL_LABELS[hallId]}</legend>
            <div className={choicesClass}>
              <label>
                <input
                  checked={!grant}
                  name={`grant-${hallId}`}
                  onChange={() => setGrant(hallId, undefined)}
                  type="radio"
                />{' '}
                볼 수 없음
              </label>
              <label>
                <input
                  checked={grant?.artworkIds === null}
                  name={`grant-${hallId}`}
                  onChange={() => setGrant(hallId, null)}
                  type="radio"
                />{' '}
                전체 (앞으로 올릴 작품 포함)
              </label>
              <label>
                <input
                  checked={Array.isArray(selectedIds)}
                  name={`grant-${hallId}`}
                  onChange={() => setGrant(hallId, [])}
                  type="radio"
                />{' '}
                고른 작품만
              </label>
            </div>
            {selectedIds ? (
              <div className={choicesClass}>
                {hallArtworks.length === 0 ? <p>아직 올린 작품이 없어요.</p> : null}
                {hallArtworks.map(artwork => {
                  const { id } = artwork;

                  return (
                    <label key={id}>
                      <input
                        checked={selectedIds.includes(id)}
                        onChange={event =>
                          setGrant(
                            hallId,
                            event.target.checked
                              ? [...selectedIds, id]
                              : selectedIds.filter(selectedId => selectedId !== id),
                          )
                        }
                        type="checkbox"
                      />{' '}
                      {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        alt=""
                        className={thumbnailClass}
                        loading="lazy"
                        src={buildGalleryImageUrl(id, 'wall')}
                      />
                      {getArtworkLabel(artworks, artwork)}
                    </label>
                  );
                })}
              </div>
            ) : null}
          </fieldset>
        );
      })}
      <PendingButton
        actionKey={actionKey}
        className={submitClass}
        pending={pending}
        tone="primary"
        type="submit"
      >
        {submitLabel}
      </PendingButton>
    </form>
  );
};

const formClass = css({ display: 'grid', gap: '4', mt: '3' });

const fieldClass = css({ display: 'grid', gap: '1', fontSize: 'sm', maxWidth: 'md' });

const fieldsetClass = css({
  display: 'grid',
  gap: '2',
  p: '3',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'border',
  borderRadius: 'lg',
});

const legendClass = css({ px: '1', fontWeight: 'semibold' });

const choicesClass = css({ display: 'flex', flexWrap: 'wrap', columnGap: '4', rowGap: '2' });

const thumbnailClass = css({
  display: 'inline-block',
  width: '12',
  height: '12',
  mr: '2',
  objectFit: 'cover',
  verticalAlign: 'middle',
});

const submitClass = css({ justifySelf: 'start' });
