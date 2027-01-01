import type { VillageStop } from '@/entities/scene/model/site-menu';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';

/** 바뀐 건물만 캐시를 갱신하도록 파일마다 버전을 따로 둡니다. */
export const EXTERIORS: Record<VillagePlaceId, string> = {
  office: '/models/village_place_office.v1.glb',
  gallery: '/models/village_place_gallery.v1.glb',
  lab: '/models/village_place_lab.v1.glb',
  studio: '/models/village_place_studio.v1.glb',
  board: '/models/village_place_board.v1.glb',
};

/** 새 목적지, 돌아온 문, 가로수길 순서로 첫 외관을 정합니다. 광장에서는 갤러리를 바라봅니다. */
export const firstExterior = (
  stop?: VillageStop,
  entrance?: VillagePlaceId | null,
): VillagePlaceId => (stop === 'plaza' ? 'gallery' : (stop ?? entrance ?? 'office'));
