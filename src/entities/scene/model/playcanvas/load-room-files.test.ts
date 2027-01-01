/* @vitest-environment node */
import {
  ADDRESS_CLAMP_TO_EDGE,
  ADDRESS_REPEAT,
  type GraphicsDevice,
  PIXELFORMAT_ETC2_RGB,
  PIXELFORMAT_ETC2_SRGB,
  PIXELFORMAT_SRGBA8,
  Texture,
} from 'playcanvas';
import {
  basisInitialize,
  basisTranscode,
} from 'playcanvas/build/playcanvas/src/framework/handlers/basis.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { INTERIOR_MAPS, ROOM_WEBP, WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';
import { loadTextures } from '@/entities/scene/model/playcanvas/load-room-files';

vi.mock('playcanvas/build/playcanvas/src/framework/handlers/basis.js', () => ({
  basisInitialize: vi.fn(),
  basisTranscode: vi.fn(),
}));
vi.mock('playcanvas', async importOriginal => ({
  ...(await importOriginal<object>()),
  Texture: vi.fn().mockImplementation(() => ({ upload: vi.fn(), setSource: vi.fn() })),
}));

const device = { extCompressedTextureETC: {} } as unknown as GraphicsDevice;
const maps = { floor: INTERIOR_MAPS.floor, backdrop: { color: true, path: WINDOW_VIEWS.morning } };

beforeEach(() => {
  vi.stubGlobal('Worker', class {});
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Uint8Array(4))),
  );
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 4, height: 4 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
});

it('방을 옮기면 압축된 밉을 재사용하고 각 장치에 마루 반복과 창밖 경계를 따로 설정해야 한다', async () => {
  vi.mocked(basisTranscode).mockImplementation((_device, _path, _data, done) => {
    done(null, { format: PIXELFORMAT_ETC2_RGB, levels: [new Uint8Array(8)], width: 4, height: 4 });
    return true;
  });
  const { signal } = new AbortController();
  const first = await loadTextures(device, maps, signal);
  const next = await loadTextures({ ...device } as GraphicsDevice, maps, signal);
  expect(next.floor).not.toBe(first.floor);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(basisTranscode).toHaveBeenCalledTimes(2);
  expect(createImageBitmap).not.toHaveBeenCalled();
  expect(Texture).toHaveBeenCalledWith(
    device,
    expect.objectContaining({ format: PIXELFORMAT_ETC2_SRGB, addressU: ADDRESS_REPEAT }),
  );
  expect(Texture).toHaveBeenCalledWith(
    device,
    expect.objectContaining({ format: PIXELFORMAT_ETC2_SRGB, addressU: ADDRESS_CLAMP_TO_EDGE }),
  );
});

it('압축 sRGB를 못 쓰는 장치는 디코더와 압축 파일을 받지 않고 기존 색 그림만 읽어야 한다', async () => {
  const { signal } = new AbortController();
  await loadTextures({} as GraphicsDevice, { floor: maps.floor }, signal);
  expect(basisInitialize).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledExactlyOnceWith(ROOM_WEBP[maps.floor.path], { signal });
  expect(Texture).toHaveBeenCalledWith({}, expect.objectContaining({ format: PIXELFORMAT_SRGBA8 }));
});

it('변환 중 퇴장하면 원본을 다시 받거나 지운 장치에 올리지 않아야 한다', async () => {
  const controller = new AbortController();
  vi.mocked(basisTranscode).mockImplementation(() => {
    controller.abort();
    return true;
  });
  const backdrop = { color: true, path: WINDOW_VIEWS.evening };
  await expect(loadTextures(device, { backdrop }, controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(Texture).not.toHaveBeenCalled();
});

it('워커가 응답하지 않아도 대기를 끝내고 원본 그림으로 방을 그려야 한다', async () => {
  vi.useFakeTimers();
  vi.mocked(basisTranscode).mockReturnValue(true);
  const { signal } = new AbortController();
  const backdrop = { color: true, path: WINDOW_VIEWS.sunset };
  const loaded = loadTextures(device, { backdrop }, signal);
  await vi.runAllTimersAsync();
  await loaded;
  expect(fetch).toHaveBeenLastCalledWith(ROOM_WEBP[backdrop.path], { signal });
  expect(createImageBitmap).toHaveBeenCalledTimes(1);

  const next = loadTextures(device, { backdrop }, signal);
  await vi.runAllTimersAsync();
  await next;
  expect(basisTranscode).toHaveBeenCalledTimes(1);
});
