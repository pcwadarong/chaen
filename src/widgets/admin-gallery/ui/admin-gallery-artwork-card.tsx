'use client';

import React, { useState } from 'react';
import { css } from 'styled-system/css';

import {
  buildGalleryImageUrl,
  type GalleryArtwork,
  type GalleryArtworkText,
} from '@/entities/gallery/model/schema';
import { deleteArtwork, updateArtwork } from '@/features/manage-gallery/api/manage-gallery-actions';
import { Button } from '@/shared/ui/button/button';
import { Input } from '@/shared/ui/input/input';
import { Textarea } from '@/shared/ui/textarea/textarea';
import type { RunGalleryAction } from '@/widgets/admin-gallery/model/use-admin-gallery';

const FIELDS: { key: Exclude<keyof GalleryArtworkText, 'description'>; label: string }[] = [
  { key: 'title', label: '이름' },
  { key: 'period', label: '기간' },
  { key: 'category', label: '분류 (캐릭터, 판소, 커미션 등)' },
  { key: 'medium', label: '재료·도구' },
  { key: 'client', label: '의뢰·작품' },
];

type AdminGalleryArtworkCardProps = {
  artwork: GalleryArtwork;
  isPending: boolean;
  onRun: RunGalleryAction;
};

/**
 * 작품 하나의 이름과 설명을 고치는 카드입니다.
 */
export const AdminGalleryArtworkCard = ({
  artwork,
  isPending,
  onRun,
}: AdminGalleryArtworkCardProps) => {
  const { category, client, description, id, medium, period, title } = artwork;
  const [text, setText] = useState({ category, client, description, medium, period, title });

  return (
    <form
      className={cardClass}
      onSubmit={event => {
        event.preventDefault();
        void onRun(() => updateArtwork({ id, text }), '작품 설명을 저장했습니다.');
      }}
    >
      {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={title}
        className={imageClass}
        loading="lazy"
        src={buildGalleryImageUrl(id, 'wall')}
      />
      {FIELDS.map(({ key, label }) => (
        <label className={fieldClass} key={key}>
          {label}
          <Input
            onChange={event => setText({ ...text, [key]: event.target.value })}
            required={key === 'title'}
            value={text[key]}
          />
        </label>
      ))}
      <label className={fieldClass}>
        설명
        <Textarea
          maxLength={2000}
          onChange={event => setText({ ...text, description: event.target.value })}
          rows={3}
          value={text.description}
        />
      </label>
      <div className={actionsClass}>
        <Button disabled={isPending} size="sm" tone="primary" type="submit">
          저장
        </Button>
        <Button
          disabled={isPending}
          onClick={() => {
            if (window.confirm(`"${title}" 작품을 삭제할까요? 되돌릴 수 없습니다.`)) {
              void onRun(() => deleteArtwork({ id }), '작품을 삭제했습니다.');
            }
          }}
          size="sm"
        >
          삭제
        </Button>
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
