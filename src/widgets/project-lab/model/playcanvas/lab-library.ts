import { addHangingPlant, addPlant } from '@/entities/walker/model/playcanvas/room-plant';
import { lathe, polar, RAD, ring } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, box, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { addShelfBooks } from '@/widgets/project-lab/model/playcanvas/lab-shelf-books';

/** 윗몰딩과 뒷판의 위쪽 끝을 같은 아치로 구부려 양옆이 튀어나오지 않게 합니다. */
const bendCrown = (positions: number[], minHeight = -Infinity) => {
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 1] < minHeight) continue;
    const t = (Math.atan2(positions[i], positions[i + 2]) / RAD - 115) / 20;
    positions[i + 1] += 0.287 * (1 - t * t);
  }
};

/** 책장은 벽체의 곡률을 그대로 따릅니다. 책을 비운 칸에는 지구본과 아래로 늘어지는 덩굴을 둡니다. */
export const addLabLibrary = (batch: ShapeBatch, floorPlant = batch) => {
  addPlant(floorPlant, [-5.05, 0, 0.65], 1);
  // 폭 40도인 아치를 18등분하면 안쪽 모서리와 원호 사이의 간격이 0.0012 이내입니다.
  const segments = 18;
  const back = lathe(
    [
      [5.866, 3.91, 0.57],
      [5.866, 1.38, 0.81],
    ],
    segments,
    95,
    135,
  );
  bendCrown(back.positions, 3.91);
  batch.add(back, { color: '#713f29', surface: 'wood' });
  for (const a of [95, 135]) {
    batch.add(box(0.172, 4.03, 0.88, 0.032), {
      at: polar(5.5, a, 0),
      turn: [0, a, 0],
      color: '#99532e',
      surface: 'wood',
    });
    for (const [w, depth, y, h] of [
      [0.257, 0.998, 0, 0.244],
      [0.204, 0.934, 0.245, 0.095],
      [0.204, 0.93, 3.57, 0.108],
      [0.242, 0.978, 3.67, 0.18],
      [0.276, 1, 3.85, 0.114],
    ]) {
      batch.add(box(w, h, depth, 0.025), {
        at: polar(5.49, a, y),
        turn: [0, a, 0],
        surface: 'wood',
        color: '#ae653c',
      });
    }
    batch.add(box(0.076, 3.168, 0.025, 0.011), {
      at: polar(5.052, a, 0.37),
      turn: [0, a, 0],
      color: '#b26c41',
      surface: 'wood',
    });
  }
  for (const y of [1.49, 2.27, 3.05, 3.91]) {
    const shelf = lathe(
      [
        [5.89, 0.059, 0.51],
        [5.57, 0.059, 0.7],
        [5.18, 0.059, 1],
        [5.05, 0.059, 1.06],
        [5.031, 0.039],
        [5.031, -0.021, 1.09],
        [5.071, -0.039, 0.87],
        [5.071, -0.084, 0.94],
        [5.098, -0.084, 0.67],
        [5.1, -0.062, 0.79],
        [5.89, -0.062, 0.53],
      ],
      segments,
      95,
      135,
    );
    if (y > 3.9) bendCrown(shelf.positions);
    batch.add(shelf, { at: [0, y, 0], color: '#af6336', surface: 'wood' });
  }
  // 굽도 책장 앞으로 빼서 밝은 마루 틈이 보이지 않게 합니다.
  batch.add(
    lathe(
      [
        [5.13, 1.48],
        [5.13, 0, 0.69],
      ],
      segments,
      95,
      135,
    ),
    { color: '#686e3e', surface: 'plaster' },
  );
  batch.add(ring(5.3, 5.04, 0.17, segments, 95, 135), {
    at: [0, 0.09, 0],
    color: '#545d37',
    surface: 'plaster',
  });
  // 문짝과 장식 테두리도 아래장과 같은 중심을 쓰므로 호를 따라 고르게 들어갑니다.
  for (let i = 0; i < 4; i++) {
    const a = 96 + i * 9.5;
    const b = a + 9.5;
    const face = lathe(
      [
        [5.118, 1.383, 0.65],
        [5.118, 1.26],
        [5.118, 0.275, 0.87],
        [5.118, 0.185, 0.63],
      ],
      5,
      a,
      b,
    );
    batch.add(face, { color: '#757949', surface: 'plaster' });
    for (const y of [0.258, 1.326])
      batch.add(ring(5.15, 5.063, 0.131, 5, a + 0.15, b - 0.15), {
        at: [0, y, 0],
        color: '#79824c',
        surface: 'plaster',
      });
    for (const side of [a + 0.61, b - 0.61])
      batch.add(box(0.083, 1.002, 0.074, 0.011), {
        at: polar(5.1, side, 0.291),
        turn: [0, side, 0],
        color: '#778049',
        surface: 'plaster',
      });
    const knob = i % 2 === 0 ? b - 1.6 : a + 1.6;
    batch.add(post(0.077, 0.036, 18), {
      at: polar(5.104, knob, 1.052),
      turn: [90, knob, 0],
      color: '#895323',
    });
    batch.add(ball(0.057, 8), { at: polar(5.063, knob, 1.052), color: '#e9ae4c' });
  }
  addShelfBooks(batch);
  addHangingPlant(batch, polar(5.35, 106, 3.11), 106);
};
