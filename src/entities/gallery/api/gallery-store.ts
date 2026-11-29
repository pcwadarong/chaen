import { randomUUID } from 'node:crypto';

import { cache } from 'react';

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import {
  type GalleryArtwork,
  type GalleryImageSize,
  type GalleryState,
  galleryStateSchema,
} from '@/entities/gallery/model/schema';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

/** 공개 URL이 없는 전용 버킷입니다. 다른 버킷과 섞으면 공개 버킷 설정이 그대로 적용됩니다. */
const GALLERY_BUCKET = 'gallery-private';
const STATE_DIRECTORY = 'state';
const ARTWORK_DIRECTORY = 'artworks';
const STATE_HISTORY_LIMIT = 5;

type StorageClient = ReturnType<typeof createServiceRoleSupabaseClient>;

/**
 * 작품 이미지의 Storage 경로를 만듭니다.
 */
const buildArtworkPath = (artworkId: string, size: GalleryImageSize) =>
  `${ARTWORK_DIRECTORY}/${artworkId}/${size}`;

/**
 * 최신 순으로 정렬된 상태 파일 경로 목록을 읽습니다.
 */
const listStatePaths = async (supabase: StorageClient): Promise<string[]> => {
  const { data, error } = await supabase.storage.from(GALLERY_BUCKET).list(STATE_DIRECTORY, {
    limit: 100,
    sortBy: { column: 'name', order: 'desc' },
  });

  // 첫 저장 전에는 버킷이 없습니다. 저장 경로는 버킷을 먼저 만들므로 이 분기에 오지 않습니다.
  if (error?.message === 'Bucket not found') return [];
  if (error) throw new Error(`[gallery] 상태 목록 조회 실패: ${error.message}`);

  return (data ?? [])
    .filter(file => file.name.endsWith('.json'))
    .map(file => `${STATE_DIRECTORY}/${file.name}`);
};

/**
 * 가장 최근 상태를 읽습니다. 저장된 적이 없으면 `null`이고, 읽기나 검증 실패는 예외입니다.
 *
 * 한 파일을 덮어쓰지 않고 저장할 때마다 새 파일을 만드는 이유: Storage CDN은 덮어쓴 파일의
 * 이전 내용을 잠시 돌려줄 수 있어, 전시실을 껐는데도 열려 있는 구간이 생깁니다.
 */
const loadLatestState = async (supabase: StorageClient): Promise<GalleryState | null> => {
  const [latestPath] = await listStatePaths(supabase);
  if (!latestPath) return null;

  const { data, error } = await supabase.storage.from(GALLERY_BUCKET).download(latestPath);
  if (error) throw new Error(`[gallery] 상태 조회 실패: ${error.message}`);

  return galleryStateSchema.parse(JSON.parse(await data.text()));
};

/**
 * 관리자 화면에서 쓰는 상태를 읽습니다. 실패를 빈 상태로 감추지 않고 예외로 알립니다.
 */
export const readGalleryStateForAdmin = async (): Promise<GalleryState> =>
  (await loadLatestState(createServiceRoleSupabaseClient())) ?? createEmptyGalleryState();

/**
 * 방문자 요청에서 쓰는 상태를 읽습니다.
 * 실패하면 `null`을 돌려주고, 호출부는 `null`을 닫힘으로 취급합니다.
 */
export const readGalleryState = cache(async (): Promise<GalleryState | null> => {
  try {
    return await readGalleryStateForAdmin();
  } catch (error) {
    console.error('[gallery] 상태를 읽지 못해 전시실을 닫힘으로 처리합니다.', error);
    return null;
  }
});

/**
 * 비공개 버킷을 준비합니다. 같은 이름의 공개 버킷이 있으면 저장을 거부합니다.
 */
const ensurePrivateBucket = async (supabase: StorageClient) => {
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) throw new Error(`[gallery] 버킷 확인 실패: ${listError.message}`);

  const bucket = buckets.find(candidate => candidate.name === GALLERY_BUCKET);

  if (bucket) {
    if (bucket.public) throw new Error('[gallery] 공개 버킷에는 작품을 저장할 수 없습니다.');
    return;
  }

  const { error } = await supabase.storage.createBucket(GALLERY_BUCKET, { public: false });
  if (error) throw new Error(`[gallery] 버킷 생성 실패: ${error.message}`);
};

/**
 * 최신 상태를 읽어 바꾼 뒤 새 파일로 저장합니다.
 * 읽기에 실패하면 저장하지 않습니다. 빈 상태로 덮어쓰면 작품 목록이 모두 사라집니다.
 */
export const updateGalleryState = async (
  update: (state: GalleryState) => GalleryState | Promise<GalleryState>,
): Promise<GalleryState> => {
  const supabase = createServiceRoleSupabaseClient();
  await ensurePrivateBucket(supabase);

  const nextState = galleryStateSchema.parse(
    await update((await loadLatestState(supabase)) ?? createEmptyGalleryState()),
  );
  const fileName = `${String(Date.now()).padStart(15, '0')}-${randomUUID()}.json`;
  const storage = supabase.storage.from(GALLERY_BUCKET);
  const { error } = await storage.upload(
    `${STATE_DIRECTORY}/${fileName}`,
    JSON.stringify(nextState),
    { contentType: 'application/json', upsert: false },
  );

  if (error) throw new Error(`[gallery] 상태 저장 실패: ${error.message}`);

  // 정리 실패는 저장 결과에 영향이 없으므로 알리기만 합니다.
  try {
    const stalePaths = (await listStatePaths(supabase)).slice(STATE_HISTORY_LIMIT);
    if (stalePaths.length > 0) await storage.remove(stalePaths);
  } catch (cleanupError) {
    console.warn('[gallery] 이전 상태 파일을 정리하지 못했습니다.', cleanupError);
  }

  return nextState;
};

/**
 * 작품 이미지 두 크기를 비공개 버킷에 저장합니다.
 */
export const uploadGalleryArtworkFiles = async (
  artwork: Pick<GalleryArtwork, 'contentType' | 'id'>,
  files: Record<GalleryImageSize, File>,
) => {
  const supabase = createServiceRoleSupabaseClient();
  await ensurePrivateBucket(supabase);

  const storage = supabase.storage.from(GALLERY_BUCKET);

  for (const size of ['wall', 'full'] as const) {
    const { error } = await storage.upload(buildArtworkPath(artwork.id, size), files[size], {
      contentType: artwork.contentType,
      upsert: false,
    });

    if (error) throw new Error(`[gallery] 작품 업로드 실패: ${error.message}`);
  }
};

/**
 * 작품 이미지 두 크기를 모두 지웁니다.
 */
export const removeGalleryArtworkFiles = async (artworkId: string) => {
  const { error } = await createServiceRoleSupabaseClient()
    .storage.from(GALLERY_BUCKET)
    .remove([buildArtworkPath(artworkId, 'wall'), buildArtworkPath(artworkId, 'full')]);

  if (error) throw new Error(`[gallery] 작품 파일 삭제 실패: ${error.message}`);
};

/**
 * 작품 이미지를 읽습니다. 호출부가 먼저 입장 권한을 확인해야 합니다.
 */
export const downloadGalleryArtworkFile = async (artworkId: string, size: GalleryImageSize) => {
  const { data, error } = await createServiceRoleSupabaseClient()
    .storage.from(GALLERY_BUCKET)
    .download(buildArtworkPath(artworkId, size));

  return error ? null : data;
};
