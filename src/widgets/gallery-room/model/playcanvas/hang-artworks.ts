import type { GraphicsDevice, Texture } from 'playcanvas';

import {
  CONCURRENT_LOADS,
  drawArtwork,
  fetchImage,
  FOCUSED_EDGE,
  SHARPEN_DELAY_MS,
  WALL_EDGE,
} from '@/widgets/gallery-room/model/draw-artwork';
import type { PlaycanvasRoom } from '@/widgets/gallery-room/model/playcanvas/create-playcanvas-room';
import {
  ART_TEXTURE,
  createTexture,
} from '@/widgets/gallery-room/model/playcanvas/load-room-files';
import { resolveFrame, type RoomWork } from '@/widgets/gallery-room/model/room-layout';

type HangArtworksParams = {
  device: GraphicsDevice;
  /** 그림이 바뀌어 다시 그려야 할 때 부릅니다. */
  onChange: () => void;
  room: Pick<PlaycanvasRoom, 'setArtwork'>;
  /** 방을 떠나면 받기를 멈추는 신호입니다. */
  signal: AbortSignal;
  works: readonly RoomWork[];
};

/**
 * 작은 이미지를 앞자리부터 걸고, 가까이 보는 작품만 선명한 것을 받아 바꿉니다.
 * 선명한 파일은 압축된 채로 들고 있어, 다시 볼 때 서버에 또 요청하지 않습니다.
 *
 * @returns `hung`은 걸 그림을 모두 걸면 끝나고, `focus`는 가까이 보는 작품을 바꿉니다.
 */
export const hangArtworks = ({ device, onChange, room, signal, works }: HangArtworksParams) => {
  const sharpBlobs = new Map<string, Blob>();
  const wallTextures = new Map<number, Texture>();
  let focused: { controller: AbortController; index: number; texture: Texture | null } | null =
    null;
  let nextIndex = 0;

  /** 받은 파일로 액자에 걸 그림을 그립니다. */
  const toCanvas = (blob: Blob, { item, slot }: RoomWork, edge: number) =>
    drawArtwork(blob, resolveFrame(slot, item.aspect), edge);

  /** 순서를 기다리던 작품을 하나씩 가져가 겁니다. 받지 못한 자리는 흰 액자로 남깁니다. */
  const work = async () => {
    while (nextIndex < works.length && !signal.aborted) {
      const index = nextIndex;
      nextIndex += 1;
      const target = works[index];

      try {
        const canvas = await toCanvas(
          await fetchImage(target.item.thumbSrc, signal),
          target,
          WALL_EDGE,
        );
        if (signal.aborted) return;

        const texture = createTexture(device, canvas, ART_TEXTURE);
        wallTextures.set(index, texture);
        // 먼저 도착한 선명한 그림을 작은 그림으로 덮지 않습니다.
        if (!(focused?.index === index && focused.texture))
          room.setArtwork(target.slot.id, texture);
        onChange();
      } catch {
        // 받지 못한 자리는 흰 액자입니다.
      }
    }
  };

  /** 다가가는 동안 선명한 파일을 받아 두고, 거의 도착하면 그려서 바꿔 겁니다. */
  const sharpen = async (current: NonNullable<typeof focused>) => {
    const target = works[current.index];
    const isGone = () => signal.aborted || current.controller.signal.aborted;
    const arrival = new Promise(resolve => {
      window.setTimeout(resolve, SHARPEN_DELAY_MS);
    });
    const blob =
      sharpBlobs.get(target.item.id) ??
      (await fetchImage(target.item.wallSrc, current.controller.signal));
    sharpBlobs.set(target.item.id, blob);

    await arrival;
    if (isGone()) return;
    const canvas = await toCanvas(blob, target, FOCUSED_EDGE);
    if (isGone()) return;

    current.texture = createTexture(device, canvas, ART_TEXTURE);
    room.setArtwork(target.slot.id, current.texture);
    onChange();
  };

  signal.addEventListener('abort', () => focused?.controller.abort());

  return {
    focus: (index: number) => {
      if (focused?.index === index) return;

      if (focused) {
        focused.controller.abort();
        if (focused.texture) {
          room.setArtwork(works[focused.index].slot.id, wallTextures.get(focused.index) ?? null);
          focused.texture.destroy();
          onChange();
        }
        focused = null;
      }
      if (!works[index]) return;

      focused = { controller: new AbortController(), index, texture: null };
      // 선명한 그림을 못 만들어도 벽에 걸린 작은 그림이 남습니다.
      sharpen(focused).catch(() => undefined);
    },
    hung: Promise.all(Array.from({ length: CONCURRENT_LOADS }, work)),
  };
};
