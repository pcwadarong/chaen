import { INTERIOR_WOOD } from '@/entities/scene/model/interior-maps';
import { loadBitmap } from '@/entities/scene/model/playcanvas/load-room-files';
import { type Detail, loadDetail } from '@/entities/walker/model/playcanvas/create-detail';
import { DETAIL_LAYERS } from '@/entities/walker/model/playcanvas/surface';

/** 갤러리 목재의 평균 밝기를 기준으로 결만 남기고, 법선 두 축은 평평하게 맞춥니다. */
export const applyInteriorGrain = (layer: Uint8Array, pixels?: Uint8ClampedArray) => {
  const neutral = 210;
  for (let i = 0; i < layer.length; i += 4) {
    layer[i] = 128;
    layer[i + 1] = 128;
    layer[i + 2] = Math.round(128 + ((pixels?.[i] ?? neutral) - neutral) * 0.6);
    layer[i + 3] = 255;
  }
};

let shared: Detail | undefined;

/** 마을과 실내에서 갤러리 판재를 공유합니다. 아래 1/4은 단면이라 결에서 뺍니다. */
export const loadRoomDetail = async (signal: AbortSignal) => {
  if (shared) return shared;
  const [detail, wood] = await Promise.all([
    loadDetail(signal),
    loadBitmap(INTERIOR_WOOD.path, signal).catch(() => null),
  ]);
  try {
    const { size } = detail;
    if (size === 1 || signal.aborted) return detail;
    // 원본을 보존하고 목재 한 칸만 새로 만듭니다. 실패한 경우 다음 진입에서 다시 받습니다.
    const layers = detail.layers.slice();
    const layer = new Uint8Array(size * size * 4);
    layers[DETAIL_LAYERS.indexOf('wood')] = layer;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (wood && context) {
      context.drawImage(wood, 0, 0, wood.width, wood.height * 0.75, 0, 0, size, size);
      applyInteriorGrain(layer, context.getImageData(0, 0, size, size).data);
      shared = { layers, size };
      return shared;
    }
    applyInteriorGrain(layer);
    return { layers, size };
  } finally {
    wood?.close();
  }
};
