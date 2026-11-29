'use client';

import { useRef, useState } from 'react';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { GALLERY_BUCKET, GALLERY_UPLOAD_LIMIT } from '@/entities/gallery/model/schema';
import {
  addArtworks,
  requestArtworkUploads,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { prepareArtworkFiles } from '@/features/manage-gallery/model/prepare-artwork-files';
import {
  runUploadBatch,
  type UploadJob,
  type UploadStatus,
} from '@/features/manage-gallery/model/run-upload-batch';
import type { useAdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';
import { createBrowserSupabaseClient } from '@/shared/lib/supabase/client';

export type QueuedUpload = UploadJob & {
  hallId: GalleryHallId;
  previewUrl: string | null;
  status: UploadStatus;
};

/**
 * 작품 업로드 대기열을 관리합니다.
 */
export const useArtworkUpload = ({
  run,
  setNotice,
  setPending,
}: Pick<ReturnType<typeof useAdminGallery>, 'run' | 'setNotice' | 'setPending'>) => {
  const [queue, setQueue] = useState<QueuedUpload[]>([]);
  const keyCountRef = useRef(0);

  /**
   * 대기열의 한 항목만 바꿉니다.
   */
  const patch = (key: string, change: Partial<QueuedUpload>) =>
    setQueue(previous => previous.map(item => (item.key === key ? { ...item, ...change } : item)));

  /**
   * 대기열에서 뺀 항목의 미리보기 메모리를 돌려줍니다.
   */
  const keepOnly = (shouldKeep: (item: QueuedUpload) => boolean) =>
    setQueue(previous =>
      previous.filter(item => {
        const isKept = shouldKeep(item);
        if (!isKept && item.previewUrl) URL.revokeObjectURL(item.previewUrl);

        return isKept;
      }),
    );

  /**
   * 주어진 항목을 올리고, 끝난 항목을 대기열에서 뺍니다.
   */
  const start = async (items: QueuedUpload[], hallId: GalleryHallId) => {
    const pendingKey = `upload:${hallId}`;
    const keyByFile = new Map(items.map(({ file, key }) => [file, key]));
    const statusByKey = new Map<string, UploadStatus>();
    const onStatus = (key: string, status: UploadStatus) => {
      statusByKey.set(key, status);
      patch(key, { status });
    };

    setPending({ key: pendingKey });
    setNotice('');
    items.forEach(({ key, uploaded }) => onStatus(key, uploaded ? 'saving' : 'waiting'));

    try {
      const storage = createBrowserSupabaseClient().storage.from(GALLERY_BUCKET);

      await runUploadBatch(items, {
        addArtworks: async uploads => {
          const isAdded = await run(
            pendingKey,
            () => addArtworks({ hallId, items: uploads }),
            `${uploads.length}점을 올렸습니다.`,
          );
          // run이 끝나면 진행 표시가 꺼지므로, 남은 묶음이 있는 동안 다른 저장을 계속 막습니다.
          setPending({ key: pendingKey });

          return isAdded;
        },
        onStatus,
        onUploaded: (key, uploaded) => patch(key, { uploaded }),
        prepare: async file => {
          const files = await prepareArtworkFiles(file);
          const key = keyByFile.get(file);
          if (key) patch(key, { previewUrl: URL.createObjectURL(files.wall) });

          return files;
        },
        requestTargets: async count => {
          const result = await requestArtworkUploads(count);
          if (!result.data) throw new Error(result.errorMessage ?? '업로드를 시작하지 못했습니다.');

          return result.data;
        },
        upload: async (target, files) => {
          for (const size of ['wall', 'full'] as const) {
            const { path, token } = target[size];
            const { error } = await storage.uploadToSignedUrl(path, token, files[size], {
              contentType: 'image/jpeg',
            });
            if (error) throw error;
          }
        },
      });
    } catch {
      items.forEach(({ key }) => {
        if (statusByKey.get(key) !== 'done') onStatus(key, 'failed');
      });
    }

    const failedCount = items.filter(({ key }) => statusByKey.get(key) === 'failed').length;
    setNotice(
      failedCount > 0
        ? `${items.length}점 중 ${failedCount}점을 올리지 못했습니다. 다시 시도해주세요.`
        : `${items.length}점을 올렸습니다.`,
    );

    keepOnly(({ key }) => statusByKey.get(key) !== 'done');
    setPending(null);
  };

  /**
   * 고른 파일을 대기열에 넣고 올리기 시작합니다.
   */
  const add = (files: File[], hallId: GalleryHallId) => {
    const images = files.filter(({ type }) => type.startsWith('image/'));

    if (images.length === 0) return setNotice('올릴 수 있는 이미지가 없습니다.');
    if (images.length > GALLERY_UPLOAD_LIMIT) {
      return setNotice(`한 번에 ${GALLERY_UPLOAD_LIMIT}장까지 올릴 수 있습니다.`);
    }

    const items = images.map(
      (file): QueuedUpload => ({
        file,
        hallId,
        key: `upload-${++keyCountRef.current}`,
        previewUrl: null,
        status: 'waiting',
        uploaded: null,
      }),
    );
    setQueue(previous => [...previous, ...items]);
    void start(items, hallId);
  };

  return {
    add,
    dismiss: (hallId: GalleryHallId) =>
      keepOnly(item => item.hallId !== hallId || item.status !== 'failed'),
    queue,
    retry: (hallId: GalleryHallId) =>
      void start(
        queue.filter(item => item.hallId === hallId && item.status === 'failed'),
        hallId,
      ),
  };
};
