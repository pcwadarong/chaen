import { createShapeData } from '@/entities/walker/model/playcanvas/shape-batch';
import { addVillageBuildings } from '@/widgets/village/model/playcanvas/add-village-buildings';
import { addVillageNature } from '@/widgets/village/model/playcanvas/add-village-nature';
import { addVillageProps } from '@/widgets/village/model/playcanvas/village-props';
import type { VillageSeason } from '@/widgets/village/model/village-season';

export type VillageShapeInput = { glow: string; season: VillageSeason };

/** 고정 소품과 불빛은 한 번만 계산하고 건물은 외관 도착 순서대로 바꿀 수 있게 나눕니다. */
export const buildVillageShapes = ({ glow, season }: VillageShapeInput) => {
  const solid = createShapeData();
  const light = createShapeData();
  const buildings = addVillageBuildings(solid, light, glow, season);
  addVillageNature(solid, light, season);
  addVillageProps(solid.add, light.add);
  return { solid: solid.pack(), light: light.pack(), buildings };
};

export type VillageShapes = ReturnType<typeof buildVillageShapes>;
