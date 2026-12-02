import { unstable_cache } from 'next/cache';

import 'server-only';

/** 크기는 파일 앞부분에 적혀 있습니다. 카메라가 넣은 미리보기가 있어도 이 안에 들어옵니다. */
const HEADER_BYTES = 262_143;
/** 크기를 읽지 못한 사진에 쓰는 비율입니다. 사진에서 가장 흔합니다. */
const FALLBACK_ASPECT = 3 / 2;

/**
 * 사진의 앞부분만 받아 가로세로 비율을 잽니다. 눕혀 찍은 사진은 세운 크기로 봅니다.
 */
const measureAspect = async (publicUrl: string): Promise<number> => {
  const response = await fetch(publicUrl, { headers: { Range: `bytes=0-${HEADER_BYTES}` } });
  if (!response.ok) throw new Error(`[photo-file] 사진 크기 조회 실패: ${response.status}`);

  const { default: sharp } = await import('sharp');
  const { height, orientation, width } = await sharp(Buffer.from(await response.arrayBuffer()), {
    failOn: 'none',
  }).metadata();
  if (!height || !width) throw new Error('[photo-file] 사진 크기를 읽지 못했습니다.');

  return (orientation ?? 1) >= 5 ? height / width : width / height;
};

/** 올린 사진은 이름이 바뀌지 않고 내용도 그대로라, 한 번 잰 값을 계속 씁니다. */
const getMeasuredAspect = unstable_cache(measureAspect, ['photo-aspect']);

/**
 * 사진의 가로세로 비율입니다. 재지 못하면 흔한 비율을 쓰고, 다음 요청에서 다시 잽니다.
 */
export const getPhotoAspect = async (publicUrl: string): Promise<number> => {
  try {
    return await getMeasuredAspect(publicUrl);
  } catch (error) {
    console.warn('[photo-file] 사진 비율을 재지 못했습니다.', error);

    return FALLBACK_ASPECT;
  }
};
