import { box, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { addFirepit } from '@/widgets/village/model/playcanvas/firepit';
import { heightAt } from '@/widgets/village/model/village-ground';
import { PHOTO_BOOTH } from '@/widgets/village/model/village-map';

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

/** 고정 소품은 기존 마을 묶음에 합칩니다. 통나무는 벤치와 같은 높이로 지면에 눕힙니다. */
export const addVillageProps = (add: Add, light: Add) => {
  addPhotoBooth(add);
  addFirepit(add, light);
};
