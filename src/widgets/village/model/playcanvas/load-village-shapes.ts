import type { VillageExterior } from '@/widgets/village/model/playcanvas/load-village-exterior';
import type {
  VillageShapeInput,
  VillageShapes,
} from '@/widgets/village/model/playcanvas/village-shapes';
import { EXTERIORS } from '@/widgets/village/model/village-exteriors';

const expected = new Set(EXTERIORS.flatMap(({ ids }) => ids));

/** 계산을 마치거나 마을을 떠나면 워커를 정리합니다. 워커 오류는 실제 배치가 정해진 뒤에 복구합니다. */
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
export const prepareVillageShapes = (glow: string, signal: AbortSignal) =>
  computeShapes({ placed: expected, glow }, signal).catch(() => null);

/**
 * 외관을 받는 동안 모든 건물이 배치된 경우의 소품을 먼저 계산합니다.
 * 파일이 빠지면 대체 건물과 게시판 받침이 달라져 실제 배치로 다시 계산합니다.
 * 워커를 쓸 수 없을 때는 메인 스레드에서 최종 배치만 한 번 계산합니다.
 */
export const loadVillageShapes = async (
  exterior: Promise<Pick<VillageExterior, 'placed'>>,
  glow: string,
  signal: AbortSignal,
  prepared = computeShapes({ placed: expected, glow }, signal),
): Promise<VillageShapes> => {
  const [{ placed }, shapes] = await Promise.all([exterior, prepared]);
  signal.throwIfAborted();
  if (shapes) {
    if (placed.size === expected.size) return shapes;
    const corrected = await computeShapes({ placed, glow }, signal);
    if (corrected) return corrected;
  }
  const { buildVillageShapes } = await import('@/widgets/village/model/playcanvas/village-shapes');
  signal.throwIfAborted();
  return buildVillageShapes({ placed, glow });
};
