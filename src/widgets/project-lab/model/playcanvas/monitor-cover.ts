import { DOTS, fitCover, tintPixels } from '@/widgets/project-lab/model/monitor-pixels';

/** 고른 프로젝트만 내려받아 첫 프레임을 작은 도트 그림으로 바꿉니다. 원본은 텍스처나 캐시에 보관하지 않습니다. */
const loadCover = async (url: string) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = DOTS.width;
  canvas.height = DOTS.height;
  const c = canvas.getContext('2d');
  if (!c) return null;
  const { x, y, width, height } = fitCover(image.naturalWidth, image.naturalHeight);
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, x, y, width, height);
  const pixels = c.getImageData(0, 0, DOTS.width, DOTS.height);
  tintPixels(pixels.data);
  c.putImageData(pixels, 0, 0);
  return canvas;
};

/** 이미 요청한 표지는 연구실 안에서 공유합니다. 교체하거나 방을 떠난 뒤 도착한 표지는 현재 모니터에 그리지 않습니다. */
export const createMonitorCovers = (paint: (cover: HTMLCanvasElement | null) => void) => {
  const cache = new Map<string, HTMLCanvasElement | 'loading'>();
  let active: string | null = null;
  /** 삽입 동작을 시작할 때 필요한 파일만 요청합니다. 실패한 파일은 다시 고르면 재시도합니다. */
  const select = (url: string | null) => {
    active = url;
    if (!url) return;
    if (!cache.has(url)) {
      cache.set(url, 'loading');
      void loadCover(url)
        .catch(() => null)
        .then(cover => {
          if (!cache.has(url)) return;
          if (cover) cache.set(url, cover);
          else cache.delete(url);
          if (active === url) paint(cover);
        });
    }
  };
  /** 장면을 해제한 뒤에는 지연된 이미지가 텍스처를 갱신하지 못하게 합니다. */
  const dispose = () => {
    active = null;
    cache.clear();
  };
  return {
    select,
    dispose,
    get current() {
      return active ? (cache.get(active) ?? null) : null;
    },
  };
};
