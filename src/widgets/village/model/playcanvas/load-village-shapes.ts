import type {
  VillageShapeInput,
  VillageShapes,
} from '@/widgets/village/model/playcanvas/village-shapes';

/** 마을의 정적 소품은 한 번 계산하면 끝나므로 성공, 실패, 이탈 모두 워커를 정리합니다. */
export const loadVillageShapes = async (
  input: Promise<VillageShapeInput>,
  signal: AbortSignal,
): Promise<VillageShapes> => {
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
      input
        .then(value => {
          if (!signal.aborted) task.postMessage(value);
        })
        .catch(reject);
    });
  } catch {
    signal.throwIfAborted();
    const value = await input;
    signal.throwIfAborted();
    const { buildVillageShapes } =
      await import('@/widgets/village/model/playcanvas/village-shapes');
    signal.throwIfAborted();
    return buildVillageShapes(value);
  } finally {
    if (abort) signal.removeEventListener('abort', abort);
    worker?.terminate();
  }
};
