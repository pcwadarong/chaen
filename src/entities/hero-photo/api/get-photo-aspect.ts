import { readJpegSize, toDisplayAspect } from '@/entities/hero-photo/lib/read-jpeg-size';
import { PHOTO_STORAGE_BUCKET } from '@/entities/hero-photo/model/config';
import { resolveFileLocation } from '@/shared/lib/storage/r2-files';

import 'server-only';

/** 크기는 파일 앞부분에 적혀 있습니다. 카메라가 넣은 미리보기가 있어도 이 안에 들어옵니다. */
const HEADER_BYTES = 262_144;
/** 크기를 읽지 못한 사진에 쓰는 비율입니다. 사진에서 가장 흔합니다. */
const FALLBACK_ASPECT = 3 / 2;

/** 올린 사진은 이름이 바뀌지 않고 내용도 그대로라, 한 번 잰 값을 Worker가 살아 있는 동안 씁니다. */
const measured = new Map<string, number>();

/**
 * 사진의 앞부분만 읽어 가로세로 비율을 잽니다. 올리는 사진은 모두 JPEG입니다.
 */
const measureAspect = async (filePath: string): Promise<number> => {
  const { bucket, key } = resolveFileLocation(PHOTO_STORAGE_BUCKET, filePath);
  const object = await bucket.get(key, { range: { length: HEADER_BYTES, offset: 0 } });
  if (!object) throw new Error(`[photo-file] 사진이 없습니다: ${filePath}`);

  const size = readJpegSize(new Uint8Array(await object.arrayBuffer()));
  if (!size?.height || !size.width) throw new Error('[photo-file] 사진 크기를 읽지 못했습니다.');

  return toDisplayAspect(size);
};

/**
 * 사진의 가로세로 비율입니다. 재지 못하면 흔한 비율을 쓰고, 다음 요청에서 다시 잽니다.
 *
 * @param filePath - `photo` 폴더 안 사진 이름
 * @returns 가로 / 세로
 */
export const getPhotoAspect = async (filePath: string): Promise<number> => {
  const saved = measured.get(filePath);
  if (saved) return saved;

  try {
    const aspect = await measureAspect(filePath);
    measured.set(filePath, aspect);

    return aspect;
  } catch (error) {
    console.warn('[photo-file] 사진 비율을 재지 못했습니다.', error);

    return FALLBACK_ASPECT;
  }
};
