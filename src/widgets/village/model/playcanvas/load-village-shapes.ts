import type {
  VillageShapeInput,
  VillageShapes,
} from '@/widgets/village/model/playcanvas/village-shapes';

/** 계산이 끝나거나 마을을 떠나면 워커를 정리합니다. 워커 오류는 메인 스레드에서 복구합니다. */
const computeShapes = async (input: VillageShapeInput, signal: AbortSignal) => {
  signal.throwIfAborted();
  let worker: Worker | undefined;
  let abort: (() => void) | undefined;
  try {
    const task = new Worker(new URL('./village-shapes.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker = task;
    return await new Promise<VillageShapes>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      task.onmessage = ({ data }: MessageEvent<VillageShapes>) => resolve(data);
      task.onerror = task.onmessageerror = reject;
      task.postMessage(input);
    });
  } catch {
    signal.throwIfAborted();
    return null;
  } finally {
    if (abort) signal.removeEventListener('abort', abort);
    worker?.terminate();
  }
};

/** 엔진이 도착하기 전에 마을을 떠나도 처리되지 않은 거절이 남지 않게 합니다. */
export const prepareVillageShapes = (input: VillageShapeInput, signal: AbortSignal) =>
  computeShapes(input, signal).catch(() => null);

/** 미리 만든 공용 소품과 건물별 기본 도형을 넘깁니다. 워커가 실패한 경우에만 직접 계산합니다. */
export const loadVillageShapes = async (
  input: VillageShapeInput,
  signal: AbortSignal,
  prepared = computeShapes(input, signal),
): Promise<VillageShapes> => {
  const shapes = await prepared;
  signal.throwIfAborted();
  if (shapes) return shapes;
  const { buildVillageShapes } = await import('@/widgets/village/model/playcanvas/village-shapes');
  signal.throwIfAborted();
  return buildVillageShapes(input);
};
