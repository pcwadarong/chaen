import type { VillagePlaceId } from '@/widgets/village/model/village-map';

/** 파일마다 노드 이름과 마을의 건물 ID가 같습니다. */
export const EXTERIORS: readonly { ids: VillagePlaceId[]; path: string }[] = [
  { ids: ['gallery', 'board'], path: '/models/village_gallery.v8.glb' },
  { ids: ['lab', 'studio', 'office'], path: '/models/village_workshops.v4.glb' },
];
