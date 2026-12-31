import { afterEach, expect, it, vi } from 'vitest';

import { createPrinterSound } from '@/widgets/office/model/printer-sound';

afterEach(() => vi.unstubAllGlobals());

it('프린터 소리를 끄면 장치를 열지 않고 다시 켜면 다음 프린터 클릭 때 열어야 한다', () => {
  const create = vi.fn();
  const close = vi.fn(async () => {});
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        create();
      }
      close = close;
    },
  );
  const sound = createPrinterSound();
  expect(sound.isOn()).toBe(true);
  sound.setOn(false);
  sound.enable();
  expect(create).not.toHaveBeenCalled();
  sound.setOn(true);
  expect(create).not.toHaveBeenCalled();
  sound.enable();
  expect(create).toHaveBeenCalledOnce();
  sound.setOn(false);
  expect(close).toHaveBeenCalledOnce();
});

it('들어오기 전에 누른 적이 없거나 소리를 껐으면 프린터가 불러도 장치를 열지 않아야 한다', () => {
  const create = vi.fn();
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        create();
      }
      close = async () => {};
    },
  );
  const sound = createPrinterSound();
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } });
  sound.call();
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
  sound.setOn(false);
  sound.call();
  expect(create).not.toHaveBeenCalled();
});
