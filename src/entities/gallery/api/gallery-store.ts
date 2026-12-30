import { randomUUID } from 'node:crypto';

import { cache } from 'react';

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import {
  GALLERY_BUCKET,
  type GalleryImageSize,
  type GalleryState,
  galleryStateSchema,
  type GalleryUploadTarget,
  type SavedGalleryState,
} from '@/entities/gallery/model/schema';
import { GalleryStaleError } from '@/entities/gallery/model/stale-error';
import { runAfterResponse } from '@/shared/lib/http/run-after-response';
import { type FilesObject, resolveFileLocation } from '@/shared/lib/storage/r2-files';

import 'server-only';

const STATE_DIRECTORY = 'state';
const ARTWORK_DIRECTORY = 'artworks';
const STATE_HISTORY_LIMIT = 5;
/**
 * 방금 만든 상태 파일은 개수를 넘어도 이 시간 동안 남깁니다.
 * 느린 저장이 노리던 이름이 그사이 지워지면, 옛 자리에 저장하고도 성공한 것으로 보입니다.
 */
const STATE_KEEP_MS = 10 * 60 * 1000;
const STATE_KEY_DIGITS = 15;
const MAX_SAVE_ATTEMPTS = 5;
const THUMBNAIL_TYPE = 'image/webp';

/**
 * 작품 이미지의 버킷 안 경로를 만듭니다.
 */
const buildArtworkPath = (artworkId: string, size: GalleryImageSize) =>
  `${ARTWORK_DIRECTORY}/${artworkId}/${size}`;

/** 브라우저가 올릴 수 있는 작품 이미지 경로입니다. id는 서버가 만든 UUID입니다. */
const UPLOADABLE_ARTWORK_PATH =
  /^artworks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(full|wall)$/;

/**
 * 브라우저가 올리려는 경로가 서버가 내준 작품 이미지 자리 모양인지 확인합니다.
 *
 * @param path - 버킷 안 경로
 * @returns `artworks/{uuid}/full` 또는 `artworks/{uuid}/wall`이면 true
 */
export const isUploadableArtworkPath = (path: string) => UPLOADABLE_ARTWORK_PATH.test(path);

/**
 * 방문자가 보는 상태 파일을 최신 순으로 찾습니다.
 * 파일 이름이 앞을 0으로 채운 숫자로 시작하고 저장할 때마다 커져, 이름 역순이 곧 최신 순입니다.
 */
const listStateFiles = async (): Promise<FilesObject[]> => {
  const { bucket, key: prefix } = resolveFileLocation(GALLERY_BUCKET, `${STATE_DIRECTORY}/`);
  const files: FilesObject[] = [];
  let cursor: string | undefined;

  do {
    const page = await bucket.list({ cursor, prefix });
    files.push(...page.objects.filter(({ key }) => key.endsWith('.json')));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return files.sort((left, right) => (left.key < right.key ? 1 : -1));
};

/**
 * 상태 파일의 이름에서 저장한 순서를 읽습니다. 저장한 적이 없으면 0입니다.
 *
 * @param latest 지금 최신 파일입니다. 저장한 적이 없으면 없습니다.
 */
const readRevision = (latest: FilesObject | undefined): number => {
  const revision = latest ? Number(latest.key.match(/\/(\d+)[^/]*$/)?.[1]) : 0;
  if (!Number.isSafeInteger(revision)) {
    throw new Error(`[gallery] 상태 파일의 순서를 알 수 없습니다: ${latest?.key}`);
  }

  return revision;
};

/**
 * 저장할 상태 파일의 이름을 정합니다.
 * 같은 상태를 읽은 저장끼리 같은 이름을 노려야, 먼저 저장한 쪽만 성공합니다.
 */
const buildStatePath = (revision: number) =>
  `${STATE_DIRECTORY}/${String(revision).padStart(STATE_KEY_DIGITS, '0')}.json`;

/**
 * 상태 파일 하나를 읽어 검증합니다. 목록에 있던 파일이 사라졌으면 예외입니다.
 */
const readStateFile = async (key: string): Promise<GalleryState> => {
  const { bucket } = resolveFileLocation(GALLERY_BUCKET, STATE_DIRECTORY);
  const object = await bucket.get(key);
  if (!object) throw new Error(`[gallery] 상태 파일이 사라졌습니다: ${key}`);

  return galleryStateSchema.parse(JSON.parse(await object.text()));
};

/**
 * 관리자 화면에서 쓰는 상태를 읽습니다. 실패를 빈 상태로 감추지 않고 예외로 알립니다.
 *
 * 한 파일을 덮어쓰지 않고 저장할 때마다 새 파일을 만드는 이유: 이름이 바뀌어야 방문자 요청이
 * 기억한 내용을 버리고 새로 읽습니다(`loadStateOnce`).
 */
export const readGalleryStateForAdmin = async (): Promise<SavedGalleryState> => {
  const [latest] = await listStateFiles();
  const state = latest ? await readStateFile(latest.key) : createEmptyGalleryState();

  return { ...state, revision: readRevision(latest) };
};

/**
 * 상태 파일은 저장할 때마다 이름이 새로 생기고 내용이 바뀌지 않아, 같은 파일이면 다시 받지 않습니다.
 * 최신 파일을 손으로 지우면 다음 저장이 그 이름을 다시 쓰므로, 올린 시각까지 비교합니다.
 */
let lastState: { key: string; state: GalleryState; uploadedAt: number } | null = null;

/**
 * 최신 파일의 이름은 요청마다 확인하고, 이미 읽은 파일의 내용만 다시 씁니다.
 * 이름을 매번 확인하므로 코드를 막거나 관을 닫으면 다음 요청부터 바로 적용됩니다.
 */
const loadStateOnce = async (): Promise<GalleryState> => {
  const [latest] = await listStateFiles();
  if (!latest) return createEmptyGalleryState();
  const { key } = latest;
  const uploadedAt = latest.uploaded.getTime();
  if (lastState?.key === key && lastState.uploadedAt === uploadedAt) return lastState.state;

  const state = await readStateFile(key);
  lastState = { key, state, uploadedAt };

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

/**
 * 최신 상태를 읽어 바꾼 뒤 새 파일로 저장합니다.
 * 읽기에 실패하면 저장하지 않습니다. 빈 상태로 덮어쓰면 작품 목록이 모두 사라집니다.
 *
 * 그사이 다른 탭이나 기기가 먼저 저장했으면, 그 결과를 다시 읽어 변경을 얹습니다.
 *
 * @param update 상태를 바꾸는 함수입니다. 여러 번 불릴 수 있어, 파일을 옮기는 일은 밖에서 합니다.
 * @param expectedRevision 화면이 알고 있는 번호입니다. 목록을 통째로 바꾸는 저장에만 넘깁니다.
 * 최신 번호와 다르면 저장하지 않고 `GalleryStaleError`를 던집니다.
 * @returns 저장한 상태입니다.
 */
export const updateGalleryState = async (
  update: (state: GalleryState) => GalleryState | Promise<GalleryState>,
  expectedRevision?: number,
): Promise<SavedGalleryState> => {
  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt += 1) {
    const files = await listStateFiles();
    const [latest] = files;
    const latestRevision = readRevision(latest);
    if (expectedRevision !== undefined && expectedRevision !== latestRevision) {
      throw new GalleryStaleError('[gallery] 다른 화면이 먼저 저장했습니다.');
    }

    const nextState = galleryStateSchema.parse(
      await update(latest ? await readStateFile(latest.key) : createEmptyGalleryState()),
    );

    const revision = latestRevision + 1;

    if (await createStateFile(buildStatePath(revision), nextState)) {
      removeStaleStateFiles(files);

      return { ...nextState, revision };
    }
  }

  throw new Error('[gallery] 다른 저장과 계속 겹쳐 저장하지 못했습니다.');
};

/**
 * 같은 이름의 파일이 없을 때만 상태를 저장합니다.
 *
 * @returns 저장했으면 true, 다른 저장이 먼저 만들었으면 false입니다.
 */
const createStateFile = async (path: string, state: GalleryState): Promise<boolean> => {
  const { bucket, key } = resolveFileLocation(GALLERY_BUCKET, path);

  try {
    const saved = await bucket.put(key, JSON.stringify(state), {
      httpMetadata: { contentType: 'application/json' },
      onlyIf: new Headers({ 'If-None-Match': '*' }),
    });

    return saved !== null;
  } catch (error) {
    throw new Error(`[gallery] 상태 저장 실패: ${(error as Error).message}`, { cause: error });
  }
};

/**
 * 오래된 상태 파일을 지웁니다. 저장 결과와 무관하므로 응답을 보낸 뒤에 합니다.
 *
 * @param files 저장하기 전의 파일입니다. 방금 만든 파일까지 더해 개수를 셉니다.
 */
const removeStaleStateFiles = (files: readonly FilesObject[]) => {
  const { bucket } = resolveFileLocation(GALLERY_BUCKET, STATE_DIRECTORY);
  const staleKeys = files
    .slice(STATE_HISTORY_LIMIT - 1)
    .filter(({ uploaded }) => uploaded.getTime() < Date.now() - STATE_KEEP_MS)
    .map(({ key }) => key);
  if (staleKeys.length === 0) return;

  runAfterResponse(() =>
    bucket
      .delete(staleKeys)
      .catch(error => console.warn('[gallery] 이전 상태 파일을 정리하지 못했습니다.', error)),
  );
};

/**
 * 작품마다 새 id와 올릴 경로를 만듭니다. 파일은 브라우저가 `/api/gallery/uploads`로 올립니다.
 */
export const createArtworkUploadTargets = (count: number): GalleryUploadTarget[] =>
  Array.from({ length: count }, () => {
    const id = randomUUID();

    return {
      full: { path: buildArtworkPath(id, 'full') },
      id,
      wall: { path: buildArtworkPath(id, 'wall') },
    };
  });

/**
 * 브라우저가 올린 작품 이미지를 비공개 버킷에 저장합니다. 같은 경로가 있으면 덮어씁니다.
 *
 * @param path - `isUploadableArtworkPath`로 확인한 경로
 * @param file - JPEG 이미지
 */
export const storeGalleryArtworkFile = async (path: string, file: Blob) => {
  const { bucket, key } = resolveFileLocation(GALLERY_BUCKET, path);

  await bucket.put(key, file, { httpMetadata: { contentType: file.type } });
};

/**
 * 작품의 두 크기(full, wall)가 모두 올라와 있는지 확인합니다.
 *
 * @param artworkId - 작품 id
 * @returns 둘 다 있으면 true
 */
export const hasUploadedArtworkFiles = async (artworkId: string): Promise<boolean> => {
  const found = await Promise.all(
    (['full', 'wall'] as const).map(size => {
      const { bucket, key } = resolveFileLocation(
        GALLERY_BUCKET,
        buildArtworkPath(artworkId, size),
      );

      return bucket.head(key);
    }),
  );

  return found.every(Boolean);
};

/**
 * 여러 작품의 모든 크기의 이미지를 한 번에 지웁니다. 아직 만들지 않은 크기는 없어도 됩니다.
 */
export const removeGalleryArtworkFiles = async (artworkIds: string[]) => {
  const { bucket } = resolveFileLocation(GALLERY_BUCKET, ARTWORK_DIRECTORY);
  const keys = artworkIds.flatMap(id =>
    (['thumb', 'wall', 'full'] as const).map(
      size => resolveFileLocation(GALLERY_BUCKET, buildArtworkPath(id, size)).key,
    ),
  );

  try {
    await bucket.delete(keys);
  } catch (error) {
    throw new Error(`[gallery] 작품 파일 삭제 실패: ${(error as Error).message}`, { cause: error });
  }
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
