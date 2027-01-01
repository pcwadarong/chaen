import {
  type GraphicsDevice,
  PIXELFORMAT_ASTC_4x4_SRGB,
  PIXELFORMAT_DXT1_SRGB,
  PIXELFORMAT_ETC2_SRGB,
  pixelFormatLinearToGamma,
  type WebglGraphicsDevice,
} from 'playcanvas';
import {
  basisInitialize,
  basisTranscode,
} from 'playcanvas/build/playcanvas/src/framework/handlers/basis.js';

import { INTERIOR_MAPS } from '@/entities/scene/model/interior-maps';

type CompressedMap = {
  format: number;
  height: number;
  levels: Uint8Array[];
  width: number;
};

// 방을 옮길 때 WebGL 장치는 바뀝니다. GPU 객체를 붙잡지 않고 마루와 최근 풍경의 압축된 밉만 남깁니다.
const cache = new Map<'floor' | 'window', { path: string; data: CompressedMap }>();
let workerTimedOut = false;

/** PlayCanvas가 불투명 ETC1S를 변환하는 순서대로 sRGB까지 지원하는 압축 형식을 찾습니다. */
const roomFormat = (device: WebglGraphicsDevice) => {
  if (device.extCompressedTextureETC) return PIXELFORMAT_ETC2_SRGB;
  if (device.extCompressedTextureETC1) return;
  if (device.extCompressedTextureASTC) return PIXELFORMAT_ASTC_4x4_SRGB;
  if (device.extCompressedTextureS3TC && device.extCompressedTextureS3TC_SRGB)
    return PIXELFORMAT_DXT1_SRGB;
};

/** 워커 초기화에 실패하면 엔진의 콜백이 오지 않아, 대기를 끝내고 원본을 읽을 수 있게 합니다. */
const transcode = (
  device: GraphicsDevice,
  path: string,
  buffer: ArrayBuffer,
  signal: AbortSignal,
) =>
  new Promise<CompressedMap | undefined>(resolve => {
    /** 워커가 늦게 응답해도 퇴장한 방의 신호와 타이머를 붙잡지 않습니다. */
    const finish = (data?: CompressedMap) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      resolve(data);
    };
    const stop = () => finish();
    // 초기화가 멈춘 워커의 대기열에 방을 옮길 때마다 작업을 더 쌓지 않습니다.
    const timer = setTimeout(() => {
      workerTimedOut = true;
      stop();
    }, 8000);
    signal.addEventListener('abort', stop, { once: true });

    // 엔진 진입점과 내부 모듈의 타입 선언에서 같은 장치의 비공개 필드를 따로 정의합니다.
    const started = basisTranscode(
      device as unknown as Parameters<typeof basisTranscode>[0],
      path,
      buffer,
      (error: unknown, data: CompressedMap) => {
        workerTimedOut = false;
        finish(error ? undefined : data);
      },
      { isKTX2: true },
    );
    if (!started) stop();
  });

/** 실내에서 처음 필요할 때만 디코더와 파일을 동시에 받고, 색을 보존할 수 없으면 원본으로 돌아갑니다. */
export const loadRoomKtx2 = async (device: GraphicsDevice, path: string, signal: AbortSignal) => {
  const format = roomFormat(device as WebglGraphicsDevice);
  if (!format || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return;

  const key = path === INTERIOR_MAPS.floor.path ? 'floor' : 'window';
  const cached = cache.get(key);
  if (cached?.path === path && cached.data.format === format) return cached.data;
  if (workerTimedOut) return;

  try {
    basisInitialize({
      glueUrl: '/decoders/basis/basis_transcoder.js',
      wasmUrl: '/decoders/basis/basis_transcoder.wasm',
      numWorkers: 1,
      maxRetries: 0,
    });
    const response = await fetch(path, { signal });
    if (!response.ok) return;
    const buffer = await response.arrayBuffer();
    signal.throwIfAborted();
    const result = await transcode(device, path, buffer, signal);
    signal.throwIfAborted();
    if (!result || pixelFormatLinearToGamma(result.format) !== format) return;

    const { width, height, levels } = result;
    const data = { width, height, levels, format };
    cache.set(key, { path, data });
    return data;
  } catch {
    signal.throwIfAborted();
  }
};
