import { isFetchStarted, takeFetch } from '@/shared/lib/assets/early-fetch';

/**
 * 빌드에서 별도 압축하는 마을 외관과 옷장 모델의 전송 주소입니다.
 * 개발 서버와 압축 해제를 지원하지 않는 브라우저에서는 기존 GLB를 그대로 씁니다.
 */
export const modelTransferUrl = (path: string) =>
  process.env.NODE_ENV === 'production' && typeof DecompressionStream === 'function'
    ? path + '.gz'
    : path;

/**
 * 미리 받은 gzip 스트림을 원본 GLB로 풉니다. 압축본이 없으면 기존 로더가 원본을 받습니다.
 * 압축을 풀 수 없어 원본을 미리 받고 있었으면, 로더가 다시 요청하지 않게 그 내용을 넘깁니다.
 * 전송 오류는 각 장면의 재시도 정책을 따르고, 이탈 시 원본을 다시 요청하지 않습니다.
 */
export const readPackedModel = async (path: string, signal?: AbortSignal) => {
  signal?.throwIfAborted();
  const url = modelTransferUrl(path);
  const isPacked = url !== path;
  if (!isPacked && !isFetchStarted(url)) return null;
  const response = await takeFetch(url, signal);
  if (response.status === 404) return null;
  if (!response.ok || !response.body)
    throw new Error(`모델을 받지 못했습니다: ${url} ${response.status}`);
  if (!isPacked) return response.arrayBuffer();
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
};
