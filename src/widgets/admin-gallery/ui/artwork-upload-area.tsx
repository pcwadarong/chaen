'use client';

import React, { useState } from 'react';
import { css, cx } from 'styled-system/css';

import type { UploadStatus } from '@/features/manage-gallery/model/run-upload-batch';
import type { AdminGalleryPending } from '@/features/manage-gallery/model/use-admin-gallery';
import type { QueuedUpload } from '@/features/manage-gallery/model/use-artwork-upload';
import { Button } from '@/shared/ui/button/button';

const STATUS_LABELS: Record<UploadStatus, string> = {
  done: '완료',
  failed: '실패',
  preparing: '변환 중',
  saving: '저장 중',
  uploading: '올리는 중',
  waiting: '대기',
};

type ArtworkUploadAreaProps = {
  onAdd: (files: File[]) => void;
  onDismiss: () => void;
  onRetry: () => void;
  pending: AdminGalleryPending;
  queue: QueuedUpload[];
};

/**
 * 여러 장을 한 번에 고르거나 끌어다 놓는 영역과, 장마다의 진행 상태입니다.
 */
export const ArtworkUploadArea = ({
  onAdd,
  onDismiss,
  onRetry,
  pending,
  queue,
}: ArtworkUploadAreaProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const finishedCount = queue.filter(
    ({ status }) => status === 'saving' || status === 'done',
  ).length;
  const failedCount = queue.filter(({ status }) => status === 'failed').length;
  const isUploading = queue.length > failedCount;
  const isBlocked = pending !== null;

  return (
    <>
      <label
        className={cx(dropClass, isDragging && !isBlocked ? dropActiveClass : undefined)}
        onDragLeave={() => setIsDragging(false)}
        onDragOver={event => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDrop={event => {
          event.preventDefault();
          setIsDragging(false);
          if (!isBlocked) onAdd(Array.from(event.dataTransfer.files));
        }}
      >
        <span className={dropTitleClass}>여러 장을 끌어다 놓거나 눌러서 고르세요</span>
        <span className={hintClass}>PNG, JPG, WebP를 한 번에 50장까지 올려요</span>
        <input
          accept="image/png,image/jpeg,image/webp"
          className={inputClass}
          disabled={isBlocked}
          multiple
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            if (files.length > 0) onAdd(files);
          }}
          type="file"
        />
      </label>
      {queue.length > 0 ? (
        <div className={queueClass}>
          <p role="status">
            {isUploading
              ? `${queue.length}장 중 ${finishedCount}장 올렸어요`
              : `${failedCount}장을 올리지 못했어요`}
          </p>
          {isUploading ? (
            <div
              aria-label="업로드 진행"
              aria-valuemax={queue.length}
              aria-valuemin={0}
              aria-valuenow={finishedCount}
              className={trackClass}
              role="progressbar"
            >
              <div
                className={fillClass}
                style={{ transform: `scaleX(${finishedCount / queue.length})` }}
              />
            </div>
          ) : null}
          <ul className={listClass}>
            {queue.map(({ file, key, previewUrl, status }) => (
              <li className={itemClass} key={key}>
                {previewUrl ? (
                  // 브라우저 메모리의 미리보기라 next/image로 최적화할 수 없습니다.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" className={thumbnailClass} src={previewUrl} />
                ) : (
                  <span aria-hidden="true" className={thumbnailClass} />
                )}
                <span className={nameClass}>{file.name}</span>
                <span className={status === 'failed' ? failedClass : hintClass}>
                  {STATUS_LABELS[status]}
                </span>
              </li>
            ))}
          </ul>
          {failedCount > 0 && !isUploading ? (
            <div className={actionsClass}>
              <Button disabled={isBlocked} onClick={onRetry} size="sm" tone="black">
                실패한 것만 다시 올리기
              </Button>
              <Button disabled={isBlocked} onClick={onDismiss} size="sm">
                목록에서 지우기
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
};

const dropClass = css({
  position: 'relative',
  display: 'grid',
  justifyItems: 'center',
  gap: '1',
  px: '4',
  py: '8',
  borderWidth: '1px',
  borderStyle: 'dashed',
  borderColor: 'borderStrong',
  borderRadius: 'lg',
  textAlign: 'center',
  cursor: 'pointer',
  _hover: { background: 'surfaceMuted' },
  _focusWithin: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const dropActiveClass = css({ background: 'surfaceMuted', borderColor: 'primary' });

const dropTitleClass = css({ fontWeight: 'medium' });

const hintClass = css({ color: 'muted', fontSize: 'sm' });

const failedClass = css({ color: 'error', fontSize: 'sm' });

const inputClass = css({ position: 'absolute', inset: '0', opacity: '0', cursor: 'pointer' });

const queueClass = css({ display: 'grid', gap: '2' });

const trackClass = css({
  height: '1.5',
  borderRadius: 'full',
  background: 'surfaceStrong',
  overflow: 'hidden',
});

const fillClass = css({
  height: 'full',
  background: 'primary',
  transformOrigin: 'left',
  transition: 'transform',
});

const listClass = css({ display: 'grid', gap: '2', maxHeight: '80', overflowY: 'auto' });

const itemClass = css({
  display: 'grid',
  gridTemplateColumns: '[2.5rem 1fr auto]',
  alignItems: 'center',
  gap: '3',
});

const thumbnailClass = css({
  width: '10',
  height: '10',
  borderRadius: 'sm',
  objectFit: 'cover',
  background: 'surfaceMuted',
});

const nameClass = css({ minWidth: '0', truncate: true, fontSize: 'sm' });

const actionsClass = css({ display: 'flex', flexWrap: 'wrap', gap: '2' });
