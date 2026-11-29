'use client';

import React from 'react';
import { css } from 'styled-system/css';

import {
  buildGalleryImageUrl,
  type GalleryArtwork,
  type GalleryArtworkText,
} from '@/entities/gallery/model/schema';
import { deleteArtwork } from '@/features/manage-gallery/api/manage-gallery-actions';
import type {
  AdminGalleryPending,
  RunGalleryAction,
} from '@/features/manage-gallery/model/use-admin-gallery';
import { Input } from '@/shared/ui/input/input';
import { Textarea } from '@/shared/ui/textarea/textarea';
import { PendingButton } from '@/widgets/admin-gallery/ui/pending-button';

const TRANSLATION_LOCALES = [
  { label: 'English', locale: 'en' },
  { label: '日本語', locale: 'ja' },
  { label: 'Français', locale: 'fr' },
] as const;

const EMPTY_TRANSLATION = { description: '', title: '' };

type AdminGalleryArtworkCardProps = {
  artwork: GalleryArtwork;
  draft: GalleryArtworkText | undefined;
  label: string;
  onChange: (text: GalleryArtworkText) => void;
  onRun: RunGalleryAction;
  onSave: (key: string) => void;
  pending: AdminGalleryPending;
};

/**
 * 작품 하나의 이름, 기간, 설명을 고치는 카드입니다.
 */
export const AdminGalleryArtworkCard = ({
  artwork: { description, id, period, title, translations },
  draft,
  label,
  onChange,
  onRun,
  onSave,
  pending,
}: AdminGalleryArtworkCardProps) => {
  const text = draft ?? { description, period, title, translations };
  const saveKey = `artwork:${id}`;
  const deleteKey = `artwork-delete:${id}`;

  /**
   * 한 언어의 이름이나 설명을 바꿉니다.
   */
  const setTranslation = (
    locale: (typeof TRANSLATION_LOCALES)[number]['locale'],
    patch: Partial<typeof EMPTY_TRANSLATION>,
  ) =>
    onChange({
      ...text,
      translations: {
        ...text.translations,
        [locale]: { ...EMPTY_TRANSLATION, ...text.translations[locale], ...patch },
      },
    });

  return (
    <form
      className={cardClass}
      onSubmit={event => {
        event.preventDefault();
        if (draft) onSave(saveKey);
      }}
    >
      {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={label}
        className={imageClass}
        loading="lazy"
        src={buildGalleryImageUrl(id, 'wall')}
      />
      <label className={fieldClass}>
        이름
        <Input
          maxLength={120}
          onChange={event => onChange({ ...text, title: event.target.value })}
          value={text.title}
        />
      </label>
      <label className={fieldClass}>
        기간
        <Input
          maxLength={100}
          onChange={event => onChange({ ...text, period: event.target.value })}
          value={text.period}
        />
      </label>
      <label className={fieldClass}>
        설명
        <Textarea
          autoResize={false}
          maxLength={2000}
          onChange={event => onChange({ ...text, description: event.target.value })}
          rows={3}
          value={text.description}
        />
      </label>
      <details>
        <summary className={summaryClass}>다른 언어 (비우면 한국어로 보여요)</summary>
        {TRANSLATION_LOCALES.map(({ label: localeLabel, locale }) => (
          <fieldset className={fieldsetClass} key={locale}>
            <legend>{localeLabel}</legend>
            <label className={fieldClass}>
              이름
              <Input
                lang={locale}
                maxLength={120}
                onChange={event => setTranslation(locale, { title: event.target.value })}
                value={text.translations[locale]?.title ?? ''}
              />
            </label>
            <label className={fieldClass}>
              설명
              <Textarea
                autoResize={false}
                lang={locale}
                maxLength={2000}
                onChange={event => setTranslation(locale, { description: event.target.value })}
                rows={2}
                value={text.translations[locale]?.description ?? ''}
              />
            </label>
          </fieldset>
        ))}
      </details>
      <div className={actionsClass}>
        <PendingButton
          actionKey={saveKey}
          disabled={!draft}
          pending={pending}
          size="sm"
          tone="primary"
          type="submit"
        >
          {draft ? '저장' : '저장됨'}
        </PendingButton>
        <PendingButton
          actionKey={deleteKey}
          onClick={() => {
            if (window.confirm(`"${label}" 작품을 삭제할까요? 되돌릴 수 없습니다.`)) {
              void onRun(deleteKey, () => deleteArtwork({ id }), '작품을 삭제했습니다.');
            }
          }}
          pending={pending}
          pendingLabel="삭제 중"
          size="sm"
        >
          삭제
        </PendingButton>
      </div>
    </form>
  );
};

const cardClass = css({
  display: 'grid',
  alignContent: 'start',
  gap: '2',
  p: '4',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'border',
  borderRadius: 'xl',
});

const imageClass = css({
  width: 'full',
  height: '48',
  objectFit: 'contain',
  background: 'surfaceMuted',
});

const fieldClass = css({ display: 'grid', gap: '1', fontSize: 'sm' });

const actionsClass = css({ display: 'flex', gap: '2', mt: '2' });

const summaryClass = css({ cursor: 'pointer', width: 'fit', fontSize: 'sm' });

const fieldsetClass = css({ display: 'grid', gap: '2', mt: '3' });
