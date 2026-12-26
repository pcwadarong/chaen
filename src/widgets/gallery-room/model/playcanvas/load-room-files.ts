import {
  ADDRESS_CLAMP_TO_EDGE,
  ADDRESS_REPEAT,
  type AppBase,
  type Asset,
  type ContainerResource,
  type Entity,
  type GraphicsDevice,
  PIXELFORMAT_RGBA8,
  PIXELFORMAT_SRGBA8,
  Texture,
} from 'playcanvas';

import type { DrawTexture } from '@/shared/lib/three/use-canvas-texture';
import type { RoomMap } from '@/widgets/gallery-room/model/room-spec';

type TextureOptions = { anisotropy: number; isColor: boolean; repeats: boolean };

/**
 * 그림을 GPU 텍스처로 만듭니다. 위쪽이 첫 줄이라, 위가 0인 모델의 UV로 그대로 읽습니다.
 *
 * @param device 그래픽 장치입니다.
 * @param source 그림입니다.
 * @param options 색이면 `isColor`로 sRGB로 읽고, 되풀이해 까는 무늬면 `repeats`를 켭니다.
 * @returns 만든 텍스처입니다. 만든 쪽이 지웁니다.
 */
export const createTexture = (
  device: GraphicsDevice,
  source: HTMLCanvasElement | ImageBitmap,
  { anisotropy, isColor, repeats }: TextureOptions,
) => {
  const address = repeats ? ADDRESS_REPEAT : ADDRESS_CLAMP_TO_EDGE;
  const texture = new Texture(device, {
    addressU: address,
    addressV: address,
    anisotropy,
    format: isColor ? PIXELFORMAT_SRGBA8 : PIXELFORMAT_RGBA8,
    height: source.height,
    width: source.width,
  });
  // 엔진의 타입에는 ImageBitmap이 빠져 있지만, 엔진이 그림 파일을 열 때 쓰는 형식입니다.
  texture.setSource(source as HTMLCanvasElement);

  return texture;
};

/** 작품처럼 색을 담은 그림을 읽는 방법입니다. */
export const ART_TEXTURE = { anisotropy: 8, isColor: true, repeats: false } as const;

/** 그림 파일을 받아 풉니다. 색을 바꾸지 않고 파일의 값 그대로 읽습니다. */
const loadBitmap = async (path: string, signal: AbortSignal) => {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`그림을 받지 못했습니다: ${path} ${response.status}`);

  return createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
};

/**
 * 방의 무늬와 색 그림을 받아 이름을 붙인 텍스처로 만듭니다.
 *
 * @param device 그래픽 장치입니다.
 * @param maps 이름을 붙인 그림입니다.
 * @param signal 떠나면 받기를 멈추는 신호입니다.
 * @returns 같은 이름의 텍스처입니다.
 * @throws 하나라도 받지 못하면 오류를 냅니다.
 */
export const loadTextures = async (
  device: GraphicsDevice,
  maps: Readonly<Record<string, RoomMap>>,
  signal: AbortSignal,
): Promise<Record<string, Texture>> => {
  const loaded = await Promise.all(
    Object.entries(maps).map(
      async ([name, map]) => [name, map, await loadBitmap(map.path, signal)] as const,
    ),
  );
  // 받는 동안 떠났으면 이미 지운 장치에 올리지 않습니다.
  if (signal.aborted) throw signal.reason;

  return Object.fromEntries(
    loaded.map(([name, { color, repeat }, bitmap]) => [
      name,
      createTexture(device, bitmap, {
        anisotropy: 8,
        isColor: color,
        repeats: repeat !== undefined,
      }),
    ]),
  );
};

/**
 * 코드로 그린 그림을 텍스처로 만듭니다.
 *
 * @param device 그래픽 장치입니다.
 * @param draw 그리는 함수입니다.
 * @param width 가로 픽셀입니다.
 * @param height 세로 픽셀입니다.
 * @returns 만든 텍스처입니다.
 */
export const createDrawnTexture = (
  device: GraphicsDevice,
  draw: DrawTexture,
  width: number,
  height: number,
) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context, width, height);

  return createTexture(device, canvas, ART_TEXTURE);
};

/**
 * 모델 파일을 받아 장면에 놓을 수 있게 꺼냅니다.
 *
 * @param app 모델을 놓을 앱입니다.
 * @param path 파일 주소입니다.
 * @param signal 떠나면 기다리기를 멈추는 신호입니다.
 * @returns 아직 장면에 넣지 않은 모델입니다.
 * @throws 모델을 받지 못하면 오류를 냅니다. 떠나서 멈춘 경우에는 `signal.reason`입니다.
 */
export const loadModel = (app: AppBase, path: string, signal: AbortSignal) =>
  new Promise<Entity>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    // 앱을 지우면 엔진이 아래 콜백을 부르지 않아, 여기서 끝냅니다.
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    app.assets.loadFromUrl(path, 'container', (error, asset?: Asset) => {
      if (signal.aborted) return;
      if (error || !asset) reject(new Error(`모델을 받지 못했습니다: ${path} ${error ?? ''}`));
      else resolve((asset.resource as ContainerResource).instantiateRenderEntity());
    });
  });
