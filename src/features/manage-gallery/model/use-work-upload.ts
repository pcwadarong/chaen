'use client';

import { useRef, useState } from 'react';

import {
  GALLERY_BUCKET,
  GALLERY_UPLOAD_LIMIT,
  type GalleryUploadTarget,
} from '@/entities/gallery/model/schema';
import { PHOTO_STORAGE_BUCKET } from '@/entities/hero-photo/model/config';
import {
  addArtworks,
  requestArtworkUploads,
  requestPhotoUploads,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { prepareArtworkFiles } from '@/features/manage-gallery/model/prepare-artwork-files';
import {
  runUploadBatch,
  type UploadedArtwork,
  type UploadJob,
  type UploadStatus,
} from '@/features/manage-gallery/model/run-upload-batch';
import type { AdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';
import type { WorkHallId } from '@/features/manage-gallery/model/works';
import { createBrowserSupabaseClient } from '@/shared/lib/supabase/client';

/** 올릴 곳입니다. 사진은 공개 저장소에, 나머지와 코드로만 볼 사진은 비공개 저장소에 올립니다. */
export type UploadPlace = {
  hallId: WorkHallId;
  isPublicFile: boolean;
  /** 올린 순서대로 걸 자리입니다. 모자라면 나머지는 벽에 걸지 않습니다. */
  slotIds?: readonly string[];
};

export type QueuedUpload = UploadJob & {
  place: UploadPlace;
  previewUrl: string | null;
  status: UploadStatus;
};

type PreparedFiles = Awaited<ReturnType<typeof prepareArtworkFiles>>;

/**
 * 그림과 사진의 업로드 대기열을 관리합니다.
 */
export const useWorkUpload = ({
  place,
  refreshPhotos,
  run,
  setNotice,
}: Pick<AdminGallery, 'refreshPhotos' | 'run' | 'setNotice'> & {
  place: (
    hallId: WorkHallId,
    works: readonly { id: string }[],
    slotIds: readonly string[],
  ) => Promise<unknown>;
}) => {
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
   * 올릴 곳에 따라 다른 저장소와 저장 방법을 고릅니다. 공개 사진은 한 크기만 올립니다.
   */
  const createTransport = ({ hallId, isPublicFile, slotIds = [] }: UploadPlace) => {
    const client = createBrowserSupabaseClient();
    const storage = client.storage.from(isPublicFile ? PHOTO_STORAGE_BUCKET : GALLERY_BUCKET);
    const send = async ({ path, token }: GalleryUploadTarget['full'], blob: Blob) => {
      const { error } = await storage.uploadToSignedUrl(path, token, blob, {
        contentType: 'image/jpeg',
      });
      if (error) throw error;
    };

    return {
      addArtworks: async (items: UploadedArtwork[]) => {
        const isAdded = await (isPublicFile
          ? refreshPhotos()
          : run(`upload:${hallId}`, () => addArtworks({ hallId, items })));
        // 걸지 못해도 올린 것은 벽에 걸지 않은 쪽에 남으므로, 올리기는 성공으로 봅니다.
        if (isAdded && slotIds.length > 0) await place(hallId, items, slotIds);

        return isAdded;
      },
      requestTargets: async (count: number) => {
        const result = await (isPublicFile
          ? requestPhotoUploads(count)
          : requestArtworkUploads(count));
        if (!result.data) throw new Error(result.errorMessage ?? '업로드를 시작하지 못했어요');

        return result.data;
      },
      upload: async (target: GalleryUploadTarget, files: PreparedFiles) => {
        if (!isPublicFile) await send(target.wall, files.wall);
        await send(target.full, files.full);
      },
    };
  };

  /**
   * 같은 곳의 항목을 올리고, 끝난 항목을 대기열에서 뺍니다.
   */
  const start = async (items: QueuedUpload[], destination: UploadPlace) => {
    const keyByFile = new Map(items.map(({ file, key }) => [file, key]));
    const statusByKey = new Map<string, UploadStatus>();
    const onStatus = (key: string, status: UploadStatus) => {
      statusByKey.set(key, status);
      patch(key, { status });
    };

    items.forEach(({ key, uploaded }) => onStatus(key, uploaded ? 'saving' : 'waiting'));

    try {
      await runUploadBatch(items, {
        ...createTransport(destination),
        onStatus,
        onUploaded: (key, uploaded) => patch(key, { uploaded }),
        prepare: async file => {
          const files = await prepareArtworkFiles(file);
          const key = keyByFile.get(file);
          if (key) patch(key, { previewUrl: URL.createObjectURL(files.wall) });

          return files;
        },
      });
    } catch {
      items.forEach(({ key }) => {
        if (statusByKey.get(key) !== 'done') onStatus(key, 'failed');
      });
    }

    const failedCount = items.filter(({ key }) => statusByKey.get(key) === 'failed').length;
    if (failedCount > 0) {
      setNotice(`${items.length}점 중 ${failedCount}점을 올리지 못했어요`, 'error');
    } else setNotice(`${items.length}점을 올렸어요`);

    keepOnly(({ key }) => statusByKey.get(key) !== 'done');
  };

  /**
   * 고른 파일을 대기열에 넣고 올리기 시작합니다.
   */
  const add = (files: File[], destination: UploadPlace) => {
    const images = files.filter(({ type }) => type.startsWith('image/'));

    if (images.length === 0) return setNotice('올릴 수 있는 이미지가 없어요', 'error');
    if (images.length > GALLERY_UPLOAD_LIMIT) {
      return setNotice(`한 번에 ${GALLERY_UPLOAD_LIMIT}장까지 올릴 수 있어요`, 'error');
    }

    const items = images.map(
      (file): QueuedUpload => ({
        file,
        key: `upload-${++keyCountRef.current}`,
        place: destination,
        previewUrl: null,
        status: 'waiting',
        uploaded: null,
      }),
    );
    setQueue(previous => [...previous, ...items]);
    void start(items, destination);
  };

  return {
    add,
    dismissFailed: () => keepOnly(({ status }) => status !== 'failed'),
    queue,
    retryFailed: () => {
      const failed = queue.filter(({ status }) => status === 'failed');
      // 걸려던 자리에는 그사이 다른 작품이 걸렸을 수 있어, 다시 올린 것은 벽에 걸지 않습니다.
      const places = new Map(
        failed.map(({ place: { hallId, isPublicFile } }) => [
          `${hallId}:${isPublicFile}`,
          { hallId, isPublicFile },
        ]),
      );

      places.forEach(destination => {
        void start(
          failed.filter(
            item =>
              item.place.hallId === destination.hallId &&
              item.place.isPublicFile === destination.isPublicFile,
          ),
          destination,
        );
      });
    },
  };
};

export type WorkUpload = ReturnType<typeof useWorkUpload>;
