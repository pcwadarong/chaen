import { useSearchParams } from 'react-router';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { GalleryCatalogPage } from '@/views/gallery/ui/gallery-catalog-page';

const ASPECTS = [1.5, 0.667, 1.5, 1.286, 1.5, 0.75, 1.5, 0.8];

const KINDS = [
  { count: 40, hallId: 'photo', hue: 200, name: 'Photo' },
  { count: 9, hallId: 'illustration', hue: 30, name: 'Illust' },
  { count: 3, hallId: 'commission', hue: 330, name: 'Commercial' },
] as const;

/** 비율과 번호가 보이는 견본 그림입니다. 잘리면 테두리가 사라져 바로 보입니다. */
const drawSample = (label: string, aspect: number, hue: number) => {
  const width = Math.round(800 * aspect);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="800"><rect x="12" y="12" width="${width - 24}" height="776" fill="hsl(${hue} 50% 72%)" stroke="hsl(${hue} 60% 35%)" stroke-width="24"/><text x="50%" y="55%" font-family="sans-serif" font-size="160" text-anchor="middle" fill="white">${label}</text></svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const buildItems = (count: number, hue: number, name: string): GalleryRoomItem[] =>
  Array.from({ length: count }, (_, index) => {
    const aspect = ASPECTS[index % ASPECTS.length];
    const src = drawSample(String(index + 1), aspect, hue);

    return {
      aspect,
      description: '',
      fullSrc: src,
      id: `${name}-${index}`,
      period: '',
      slotId: null,
      thumbSrc: src,
      title: `${name} ${index + 1}`,
      wallSrc: src,
    };
  });

const SAMPLES = KINDS.map(({ count, hallId, hue, name }) => ({
  hallId,
  items: buildItems(count, hue, name),
  name,
}));

/**
 * DB와 이미지 서버 없이 글로 보는 갤러리를 띄워 보는 화면입니다.
 * `?kinds=1`이면 한 종류만, `?kinds=0`이면 코드만 받고, `?from=commission`이면 그 종류부터 보여줍니다.
 */
const GalleryCatalogTestPage = () => {
  const [query] = useSearchParams();
  const kinds = SAMPLES.slice(0, Number(query.get('kinds') ?? SAMPLES.length));
  const initialHallId = kinds.find(({ hallId }) => hallId === query.get('from'))?.hallId;

  return (
    <GalleryCatalogPage
      hasOpenHall={kinds.length > 0}
      initialHallId={initialHallId}
      kinds={kinds}
    />
  );
};

export default GalleryCatalogTestPage;
