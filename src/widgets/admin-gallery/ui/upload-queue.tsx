'use client';

import React from 'react';
import { css, cva } from 'styled-system/css';

import type { UploadStatus } from '@/features/manage-gallery/model/run-upload-batch';
import type { QueuedUpload } from '@/features/manage-gallery/model/use-work-upload';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

type UploadQueueProps = {
  onDismissFailed: () => void;
  onRetryFailed: () => void;
  queue: readonly QueuedUpload[];
};

const STATUS_LABELS: Record<UploadStatus, string> = {
  done: '끝남',
  failed: '실패',
  preparing: '준비 중',
  saving: '저장 중',
  uploading: '올리는 중',
  waiting: '기다리는 중',
};

/**
 * 올리고 있는 작품과 올리지 못한 작품을 보여줍니다.
 */
export const UploadQueue = ({ onDismissFailed, onRetryFailed, queue }: UploadQueueProps) => {
  if (queue.length === 0) return null;

  const failedCount = queue.filter(({ status }) => status === 'failed').length;
  const doneCount = queue.filter(({ status }) => status === 'saving' || status === 'done').length;
  const isRunning = queue.some(({ status }) => status !== 'failed' && status !== 'done');

  return (
    <section aria-label="올리는 작품" className={panelClass}>
      <div className={headClass}>
        <p aria-live="polite">
          {isRunning
            ? `${queue.length}점 중 ${doneCount}점 올렸어요`
            : `${failedCount}점을 올리지 못했어요`}
        </p>
        {!isRunning && failedCount > 0 ? (
          <span className={actionsClass}>
            <button className={textButtonClass} onClick={onRetryFailed} type="button">
              다시 올리기
            </button>
            <button className={textButtonClass} onClick={onDismissFailed} type="button">
              지우기
            </button>
          </span>
        ) : null}
      </div>
      <ul className={listClass}>
        {queue.map(({ file, key, previewUrl, status }) => (
          <li className={itemClass({ status })} key={key} title={file.name}>
            {previewUrl ? <WorkImage alt="" className={imageClass} src={previewUrl} /> : null}
            <span className={statusClass}>{STATUS_LABELS[status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

const panelClass = css({
  display: 'grid',
  gap: '3',
  p: '4',
  borderRadius: '2xl',
  background: 'surfaceMuted',
  fontSize: 'sm',
  minWidth: '0',
});

const headClass = css({ display: 'flex', justifyContent: 'space-between', gap: '3' });

const actionsClass = css({ display: 'flex', gap: '4' });

const textButtonClass = css({ color: 'primary', fontWeight: 'semibold', cursor: 'pointer' });

const listClass = css({ display: 'flex', gap: '2', overflowX: 'auto', listStyle: 'none' });

const itemClass = cva({
  base: {
    position: 'relative',
    flex: 'none',
    width: '20',
    height: '20',
    overflow: 'hidden',
    borderRadius: 'lg',
    background: 'surfaceStrong',
    color: 'white',
  },
  variants: {
    status: {
      done: {},
      failed: { outline: '[2px solid var(--colors-error)]', outlineOffset: '[-2px]' },
      preparing: {},
      saving: {},
      uploading: {},
      waiting: { opacity: '0.6' },
    },
  },
});

const imageClass = css({ width: 'full', height: 'full', objectFit: 'cover' });

const statusClass = css({
  position: 'absolute',
  insetInline: '0',
  bottom: '0',
  py: '1',
  fontSize: 'xs',
  textAlign: 'center',
  background: '[rgb(0 0 0 / 0.6)]',
});
