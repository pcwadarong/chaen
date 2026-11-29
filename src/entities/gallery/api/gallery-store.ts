import { randomUUID } from 'node:crypto';

import { after } from 'next/server';
import { cache } from 'react';

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import {
  GALLERY_BUCKET,
  type GalleryImageSize,
  type GalleryState,
  galleryStateSchema,
  type GalleryUploadTarget,
} from '@/entities/gallery/model/schema';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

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
const loadState = async (
  supabase: StorageClient,
  [latestPath]: string[],
): Promise<GalleryState | null> => {
  if (!latestPath) return null;

  const { data, error } = await supabase.storage.from(GALLERY_BUCKET).download(latestPath);
  if (error) throw new Error(`[gallery] 상태 조회 실패: ${error.message}`);

  return galleryStateSchema.parse(JSON.parse(await data.text()));
};

/**
 * 관리자 화면에서 쓰는 상태를 읽습니다. 실패를 빈 상태로 감추지 않고 예외로 알립니다.
 */
export const readGalleryStateForAdmin = async (): Promise<GalleryState> => {
  const supabase = createServiceRoleSupabaseClient();

  return (await loadState(supabase, await listStatePaths(supabase))) ?? createEmptyGalleryState();
};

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

let isBucketVerified = false;

/**
 * 비공개 버킷을 준비합니다. 같은 이름의 공개 버킷이 있으면 저장을 거부합니다.
 * 확인한 결과는 인스턴스가 살아 있는 동안 다시 묻지 않습니다.
 */
const ensurePrivateBucket = async (supabase: StorageClient) => {
  if (isBucketVerified) return;

  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) throw new Error(`[gallery] 버킷 확인 실패: ${listError.message}`);

  const bucket = buckets.find(candidate => candidate.name === GALLERY_BUCKET);
  if (bucket?.public) throw new Error('[gallery] 공개 버킷에는 작품을 저장할 수 없습니다.');

  if (!bucket) {
    const { error } = await supabase.storage.createBucket(GALLERY_BUCKET, { public: false });
    if (error) throw new Error(`[gallery] 버킷 생성 실패: ${error.message}`);
  }

  isBucketVerified = true;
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

  const paths = await listStatePaths(supabase);
  const nextState = galleryStateSchema.parse(
    await update((await loadState(supabase, paths)) ?? createEmptyGalleryState()),
  );
  const fileName = `${String(Date.now()).padStart(15, '0')}-${randomUUID()}.json`;
  const storage = supabase.storage.from(GALLERY_BUCKET);
  const { error } = await storage.upload(
    `${STATE_DIRECTORY}/${fileName}`,
    JSON.stringify(nextState),
    { contentType: 'application/json', upsert: false },
  );

  if (error) throw new Error(`[gallery] 상태 저장 실패: ${error.message}`);

  // 정리는 저장 결과와 무관하므로 응답을 보낸 뒤에 합니다. 방금 만든 파일까지 더해 개수를 셉니다.
  const stalePaths = paths.slice(STATE_HISTORY_LIMIT - 1);
  if (stalePaths.length > 0) {
    after(async () => {
      const { error: cleanupError } = await storage.remove(stalePaths);
      if (cleanupError)
        console.warn('[gallery] 이전 상태 파일을 정리하지 못했습니다.', cleanupError);
    });
  }

  return nextState;
};

/**
 * 브라우저가 저장소에 바로 올릴 수 있는 일회용 업로드 주소를 작품마다 만듭니다.
 * 파일이 함수를 거치지 않아 Vercel의 본문 제한 4.5MB를 받지 않습니다.
 */
export const createArtworkUploadTargets = async (count: number): Promise<GalleryUploadTarget[]> => {
  const supabase = createServiceRoleSupabaseClient();
  await ensurePrivateBucket(supabase);

  const storage = supabase.storage.from(GALLERY_BUCKET);
  const createSlot = async (artworkId: string, size: GalleryImageSize) => {
    const { data, error } = await storage.createSignedUploadUrl(buildArtworkPath(artworkId, size));
    if (error) throw new Error(`[gallery] 업로드 주소 생성 실패: ${error.message}`);

    return { path: data.path, token: data.token };
  };

  return Promise.all(
    Array.from({ length: count }, async () => {
      const id = randomUUID();
      const [full, wall] = await Promise.all([createSlot(id, 'full'), createSlot(id, 'wall')]);

      return { full, id, wall };
    }),
  );
};

/**
 * 여러 작품의 이미지 두 크기를 한 번에 지웁니다.
 */
export const removeGalleryArtworkFiles = async (artworkIds: string[]) => {
  const { error } = await createServiceRoleSupabaseClient()
    .storage.from(GALLERY_BUCKET)
    .remove(artworkIds.flatMap(id => [buildArtworkPath(id, 'wall'), buildArtworkPath(id, 'full')]));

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
