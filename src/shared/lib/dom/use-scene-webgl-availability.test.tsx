/* @vitest-environment jsdom */

import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';

describe('useSceneWebglAvailability', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([true, false])(
    '첫 화면에서 WebGL2 지원 여부를 %s로 확인했다면 첫 장면만 결과를 재사용해야 한다',
    async available => {
      vi.stubGlobal('__chaenWebgl2', available);
      const probe = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      const first = renderHook(() => useSceneWebglAvailability());
      expect(first.result.current).toBe(available);
      expect(probe).not.toHaveBeenCalled();
      first.unmount();

      const next = renderHook(() => useSceneWebglAvailability());
      expect(next.result.current).toBe(false);
      expect(probe).toHaveBeenCalledOnce();
    },
  );

  it('WebGL context를 만들 수 있을 때, useSceneWebglAvailability는 true를 반환해야 한다', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((contextId: string) =>
      contextId === 'webgl2'
        ? ({
            isContextLost: () => false,
          } as unknown as RenderingContext)
        : null) as typeof HTMLCanvasElement.prototype.getContext);

    const { result } = renderHook(() => useSceneWebglAvailability());

    await waitFor(() => {
      expect(result.current).toBe(true);
    });
  });

  it('WebGL context를 만들 수 없을 때, useSceneWebglAvailability는 false를 반환해야 한다', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    const { result } = renderHook(() => useSceneWebglAvailability());

    await waitFor(() => {
      expect(result.current).toBe(false);
    });
  });

  it('WebGL1만 지원하는 브라우저라면, 엔진이 그릴 수 없으므로 false를 반환해야 한다', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((contextId: string) =>
      contextId === 'webgl' ? {} : null) as typeof HTMLCanvasElement.prototype.getContext);

    const { result } = renderHook(() => useSceneWebglAvailability());

    await waitFor(() => {
      expect(result.current).toBe(false);
    });
  });

  it('getContext 호출이 예외를 던질 때, useSceneWebglAvailability는 false를 반환해야 한다', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('context blocked');
    });

    const { result } = renderHook(() => useSceneWebglAvailability());

    await waitFor(() => {
      expect(result.current).toBe(false);
    });
  });
});
