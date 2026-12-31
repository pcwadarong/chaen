import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { box, cone, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { POLLEN } from '@/widgets/village/model/playcanvas/roadside';
import { heightAt } from '@/widgets/village/model/village-ground';
import { CAMP_LOGS, CAMPFIRE, PHOTO_BOOTH } from '@/widgets/village/model/village-map';

type Add = ShapeBatch['add'];

/** 정식 외관을 넣기 전까지 크림색 외벽, 붉은 커튼과 카메라 표식으로 부스 자리를 표시합니다. */
const addPhotoBooth = (add: Add) => {
  const { x, z, halfX, halfZ, top } = PHOTO_BOOTH;
  const y = heightAt(x, z);
  const front = z + halfZ;
  const cream = '#ffedc3';
  const ink = '#653715';
  add(box(2 * halfX, top + 0.06, 2 * halfZ, 0.14), { at: [x, y - 0.06, z], color: cream });
  const fold = post(0.16, top - 1.1, 8);
  for (let i = -1.5; i <= 1.5; i++) {
    add(fold, {
      at: [x + i * 0.3, y + (top - 0.9) / 2, front],
      scale: [1, 1, 0.55],
      color: '#bf372d',
      finish: 'cloth',
    });
  }
  const lensY = y + top - 0.54;
  add(box(0.86, 0.49, 0.08), { at: [x, lensY - 0.245, front + 0.02], color: ink });
  add(box(0.33, 0.14, 0.07), { at: [x, lensY + 0.22, front + 0.02], color: ink });
  add(post(0.18, 0.05, 12), { at: [x, lensY, front + 0.06], turn: [90, 0, 0], color: cream });
  add(post(0.126, 0.03, 12), { at: [x, lensY, front + 0.084], turn: [90, 0, 0], color: ink });
};

/** 화덕은 밑면이 없는 마을의 반구를 돌로 둘러 만들고, 불꽃은 창과 같은 발광 묶음에 넣습니다. */
const addCampfire = (add: Add, light: Add) => {
  const { x, z, radius } = CAMPFIRE;
  const y = heightAt(x, z);
  for (let i = 0; i < 9; i++) {
    const angle = (i * 2 * Math.PI) / 9;
    const u = x + (radius - 0.21) * Math.sin(angle);
    const v = z + (radius - 0.21) * Math.cos(angle);
    add(POLLEN, {
      at: [u, heightAt(u, v) - 0.01, v],
      color: i % 2 ? '#baa997' : '#978a80',
      surface: 'stone',
      scale: [0.25, 0.27, 0.25],
    });
  }
  const wood = post(0.108, 0.94, 8);
  for (const angle of [-45, 45]) {
    add(wood, { at: [x, y + 0.12, z], turn: [90, angle, 0], color: '#804221', surface: 'wood' });
  }
  light(cone(0.32, 0, 0.99, 8), { at: [x, y + 0.64, z], color: '#ff7b14', turn: [0, 0, -7] });
  const flame = cone(0.2, 0, 0.64, 6);
  for (const side of [-1, 1]) {
    light(flame, {
      at: [x + side * 0.14, y + 0.46, z + side * 0.16],
      color: '#ffce39',
      turn: [0, 0, -side * 18],
    });
  }
};

/** 임시 소품도 기존 마을 묶음에 합칩니다. 통나무는 벤치와 같은 높이로 지면에 눕힙니다. */
export const addVillageProps = (add: Add, light: Add) => {
  addPhotoBooth(add);
  addCampfire(add, light);
  const radius = SEAT_HEIGHT / 2;
  const log = post(radius, 1.65, 12);
  for (const { x, z, turn } of CAMP_LOGS) {
    add(log, {
      at: [x, heightAt(x, z) + radius, z],
      turn: [90, turn + 90, 0],
      color: '#aa6331',
      surface: 'wood',
    });
  }
};
