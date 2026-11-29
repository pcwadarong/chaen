import { GALLERY_UPLOAD_LIMIT, type GalleryUploadTarget } from '@/entities/gallery/model/schema';

export type UploadStatus = 'done' | 'failed' | 'preparing' | 'saving' | 'uploading' | 'waiting';

export type UploadedArtwork = { height: number; id: string; width: number };

/** `uploaded`가 있으면 파일은 이미 올라가 있어, 목록에 추가만 하면 됩니다. */
export type UploadJob = { file: File; key: string; uploaded: UploadedArtwork | null };

type PreparedFiles = { full: Blob; height: number; wall: Blob; width: number };

type UploadBatchDependencies = {
  addArtworks: (items: UploadedArtwork[]) => Promise<boolean>;
  onStatus: (key: string, status: UploadStatus) => void;
  onUploaded: (key: string, uploaded: UploadedArtwork) => void;
  prepare: (file: File) => Promise<PreparedFiles>;
  requestTargets: (count: number) => Promise<GalleryUploadTarget[]>;
  upload: (target: GalleryUploadTarget, files: PreparedFiles) => Promise<void>;
};

const MAX_PARALLEL_UPLOADS = 3;

/**
 * 요청 하나에 담을 수 있는 만큼을 올립니다. 디코딩은 한 장씩, 전송은 세 장씩 겹치고, 목록에는 한 번에 추가합니다.
 * 큰 그림을 동시에 디코딩하면 메모리가 치솟아 브라우저가 멈춥니다.
 * 한 장이 실패해도 나머지는 계속 올리고, 고른 순서대로 추가합니다.
 */
const runUploadChunk = async (
  jobs: UploadJob[],
  { addArtworks, onStatus, onUploaded, prepare, requestTargets, upload }: UploadBatchDependencies,
): Promise<void> => {
  const uploadedByKey = new Map(
    jobs.flatMap(({ key, uploaded }) => (uploaded ? [[key, uploaded] as const] : [])),
  );
  const waitingJobs = jobs.filter(({ uploaded }) => !uploaded);
  const targets = waitingJobs.length > 0 ? await requestTargets(waitingJobs.length) : [];
  const activeUploads = new Set<Promise<void>>();

  for (const [index, { file, key }] of waitingJobs.entries()) {
    if (activeUploads.size >= MAX_PARALLEL_UPLOADS) await Promise.race(activeUploads);

    try {
      const target = targets[index];
      if (!target) throw new Error('업로드 주소가 부족합니다.');

      onStatus(key, 'preparing');
      const files = await prepare(file);
      onStatus(key, 'uploading');

      const activeUpload: Promise<void> = upload(target, files)
        .then(() => {
          const uploaded = { height: files.height, id: target.id, width: files.width };
          uploadedByKey.set(key, uploaded);
          onUploaded(key, uploaded);
          onStatus(key, 'saving');
        })
        .catch(() => onStatus(key, 'failed'))
        .finally(() => activeUploads.delete(activeUpload));
      activeUploads.add(activeUpload);
    } catch {
      onStatus(key, 'failed');
    }
  }

  await Promise.all(activeUploads);

  const uploadedJobs = jobs.flatMap(({ key }) => {
    const uploaded = uploadedByKey.get(key);

    return uploaded ? [{ key, uploaded }] : [];
  });
  if (uploadedJobs.length === 0) return;

  const isAdded = await addArtworks(uploadedJobs.map(({ uploaded }) => uploaded));
  uploadedJobs.forEach(({ key }) => onStatus(key, isAdded ? 'done' : 'failed'));
};

/**
 * 여러 작품을 요청 한도만큼 나눠 올립니다.
 * 실패한 항목은 여러 번 고른 것이 쌓여 한도를 넘을 수 있고, 나누지 않으면 다시 시도가 계속 거절됩니다.
 */
export const runUploadBatch = async (
  jobs: UploadJob[],
  dependencies: UploadBatchDependencies,
): Promise<void> => {
  for (let start = 0; start < jobs.length; start += GALLERY_UPLOAD_LIMIT) {
    await runUploadChunk(jobs.slice(start, start + GALLERY_UPLOAD_LIMIT), dependencies);
  }
};
