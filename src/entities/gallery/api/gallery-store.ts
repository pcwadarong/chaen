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
import { resolveFileLocation } from '@/shared/lib/storage/r2-files';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

import 'server-only';

const STATE_DIRECTORY = 'state';
const ARTWORK_DIRECTORY = 'artworks';
const STATE_HISTORY_LIMIT = 5;
const THUMBNAIL_TYPE = 'image/webp';
/** 브라우저가 올릴 때와 같은 크기와 화질입니다. */
const FULL_EDGE = 2400;
const WALL_EDGE = 1024;
const JPEG_QUALITY = 92;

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
 * 방문자가 보는 상태 파일의 R2 키를 최신 순으로 읽습니다.
 * 파일 이름이 저장 시각(앞을 0으로 채운 숫자)으로 시작해, 이름 역순이 곧 최신 순입니다.
 */
const listPublishedStateKeys = async (): Promise<string[]> => {
  const { bucket, key: prefix } = resolveFileLocation(GALLERY_BUCKET, `${STATE_DIRECTORY}/`);
  const keys: string[] = [];
  let cursor: string | undefined;

  do {
    const page = await bucket.list({ cursor, prefix });
    keys.push(...page.objects.map(({ key }) => key).filter(key => key.endsWith('.json')));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return keys.sort().reverse();
};

/** 상태 파일은 저장할 때마다 이름이 새로 생기고 내용이 바뀌지 않아, 이름이 같으면 다시 받지 않습니다. */
let lastState: { key: string; state: GalleryState } | null = null;

/**
 * 최신 파일의 이름은 요청마다 확인하고, 이미 읽은 파일의 내용만 다시 씁니다.
 * 이름을 매번 확인하므로 코드를 막거나 관을 닫으면 다음 요청부터 바로 적용됩니다.
 */
const loadStateOnce = async (): Promise<GalleryState> => {
  const [key] = await listPublishedStateKeys();
  if (!key) return createEmptyGalleryState();
  if (lastState?.key === key) return lastState.state;

  const { bucket } = resolveFileLocation(GALLERY_BUCKET, STATE_DIRECTORY);
  const object = await bucket.get(key);
  if (!object) throw new Error(`[gallery] 상태 파일이 사라졌습니다: ${key}`);

  const state = galleryStateSchema.parse(JSON.parse(await object.text()));
  lastState = { key, state };

  return state;
};

/**
 * 방문자 요청에서 쓰는 상태를 읽습니다.
 * 실패하면 `null`을 돌려주고, 호출부는 `null`을 닫힘으로 취급합니다.
 */
export const readGalleryState = cache(async (): Promise<GalleryState | null> => {
  try {
    return await loadStateOnce();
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
 * 여러 작품의 모든 크기의 이미지를 한 번에 지웁니다. 아직 만들지 않은 크기는 없어도 됩니다.
 */
export const removeGalleryArtworkFiles = async (artworkIds: string[]) => {
  const { error } = await createServiceRoleSupabaseClient()
    .storage.from(GALLERY_BUCKET)
    .remove(
      artworkIds.flatMap(id =>
        (['thumb', 'wall', 'full'] as const).map(size => buildArtworkPath(id, size)),
      ),
    );

  if (error) throw new Error(`[gallery] 작품 파일 삭제 실패: ${error.message}`);
};

/**
 * 작품 이미지를 읽습니다. 호출부가 먼저 입장 권한을 확인해야 합니다.
 *
 * @param artworkId - 작품 id
 * @param size - 읽을 크기
 * @returns 이미지 파일. 없으면 `null`
 */
export const downloadGalleryArtworkFile = async (
  artworkId: string,
  size: GalleryImageSize,
): Promise<Blob | null> => {
  const { bucket, key } = resolveFileLocation(GALLERY_BUCKET, buildArtworkPath(artworkId, size));
  const object = await bucket.get(key);
  if (!object) return null;

  return new Blob([await object.arrayBuffer()], {
    type: object.httpMetadata?.contentType ?? '',
  });
};

/**
 * 벽에 거는 작은 이미지를 읽습니다. 아직 없으면 벽에 거는 큰 이미지를 그대로 돌려줍니다.
 * 호출부가 먼저 입장 권한을 확인해야 합니다.
 *
 * Workers에서는 sharp가 돌지 않아 그 자리에서 만들지 않습니다. 옮겨 온 작품은 작은 이미지가
 * 모두 있습니다.
 *
 * @param artwork - 작품 id와 원본 형식
 * @returns 이미지와 형식. 둘 다 없으면 `null`
 */
export const downloadGalleryThumbnail = async ({
  contentType,
  id,
}: Pick<GalleryState['artworks'][number], 'contentType' | 'id'>): Promise<{
  contentType: string;
  file: Blob;
} | null> => {
  const saved = await downloadGalleryArtworkFile(id, 'thumb');
  if (saved) return { contentType: THUMBNAIL_TYPE, file: saved };

  const wall = await downloadGalleryArtworkFile(id, 'wall');

  return wall && { contentType, file: wall };
};

/**
 * 공개 저장소에 있던 사진을 작품으로 저장합니다. 위치 정보는 남기지 않습니다.
 */
export const storePhotoAsArtwork = async (
  artworkId: string,
  file: Blob,
): Promise<Pick<GalleryState['artworks'][number], 'contentType' | 'height' | 'width'>> => {
  const supabase = createServiceRoleSupabaseClient();
  await ensurePrivateBucket(supabase);

  const { default: sharp } = await import('sharp');
  const source = Buffer.from(await file.arrayBuffer());
  const encode = (edge: number) =>
    sharp(source)
      .rotate()
      .resize(edge, edge, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer({ resolveWithObject: true });
  const upload = async (size: GalleryImageSize, bytes: Buffer) => {
    const { error } = await supabase.storage
      .from(GALLERY_BUCKET)
      .upload(buildArtworkPath(artworkId, size), new Blob([new Uint8Array(bytes)]), {
        contentType: 'image/jpeg',
        upsert: true,
      });
    if (error) throw new Error(`[gallery] 사진 저장 실패: ${error.message}`);
  };
  const [full, wall] = await Promise.all([encode(FULL_EDGE), encode(WALL_EDGE)]);

  await Promise.all([upload('full', full.data), upload('wall', wall.data)]);

  return { contentType: 'image/jpeg', height: full.info.height, width: full.info.width };
};
