import { createShapeData } from '@/entities/walker/model/playcanvas/shape-batch';
import { addVillageBuildings } from '@/widgets/village/model/playcanvas/add-village-buildings';
import { addVillageNature } from '@/widgets/village/model/playcanvas/add-village-nature';
import { addVillageProps } from '@/widgets/village/model/playcanvas/village-props';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';

export type VillageShapeInput = { placed: ReadonlySet<VillagePlaceId>; glow: string };

/** 장치 없이 나무, 길가 소품과 불빛을 모읍니다. 외관을 못 받은 건물만 기본 모양으로 채웁니다. */
export const buildVillageShapes = ({ placed, glow }: VillageShapeInput) => {
  const solid = createShapeData();
  const light = createShapeData();
  addVillageBuildings(solid, light, placed, glow);
  addVillageNature(solid, light);
  addVillageProps(solid.add, light.add);
  return { solid: solid.pack(), light: light.pack() };
};

export type VillageShapes = ReturnType<typeof buildVillageShapes>;
