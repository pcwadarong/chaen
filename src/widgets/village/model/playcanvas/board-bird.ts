import { type AppBase, BoundingSphere, Entity, type Material, MeshInstance } from 'playcanvas';

import {
  ball,
  buildShapeMesh,
  cone,
  createShapeData,
} from '@/entities/walker/model/playcanvas/shape-batch';
import { BOARD_PERCH, VILLAGE_PLACES } from '@/widgets/village/model/village-map';

/** 가운데에서 1, 앞뒤로 반폭만큼 떨어지면 0이 되는 짧은 동작입니다. */
const pulse = (time: number, center: number, half: number) => {
  const distance = Math.abs(time - center) / half;
  return distance < 1 ? Math.cos((distance * Math.PI) / 2) ** 2 : 0;
};

/** 소리를 끈 동안에는 두 마디 사이에 쉬고, 한 마디 안에서도 음마다 길이와 세기를 달리합니다. */
const chirp = (time: number) => {
  const t = time % 6.8;
  return (
    pulse(t, 1, 0.14) +
    0.7 * pulse(t, 1.24, 0.09) +
    pulse(t, 1.54, 0.15) +
    0.8 * pulse(t, 4.8, 0.12) +
    pulse(t, 5.12, 0.17)
  );
};

/**
 * 새소리의 세기(0~1)에 맞춰 부리와 목을 엽니다. 소리를 끄면(null) 스스로 지저귑니다.
 * 저녁에는 귀뚜라미만 울고, 동작 줄이기를 켜면 눈을 뜬 채 멈춥니다.
 */
export const boardBirdPose = (
  seconds: number,
  level: number | null,
  evening: boolean,
  reduced = false,
) => {
  const t = reduced ? 0 : seconds;
  const song = reduced || evening ? 0 : (level ?? chirp(t));
  const glance = pulse(t % 9.3, 2.95, 0.84) - pulse(t % 9.3, 6.2, 0.65);
  const blink = pulse(t % 7.1, 2.21, 0.09) + pulse(t % 7.1, 5.55, 0.085);
  return {
    beak: 35 * song,
    breath: 1 + 0.025 * Math.sin(t * 3.6) + 0.035 * song,
    eyes: 1 - 0.93 * blink,
    pitch: -5 * song + 1.6 * Math.sin(t * 1.9),
    roll: 4 * glance,
    yaw: 71 + 13 * glance + 2 * Math.sin(t * 1.4),
  };
};

/** 발밑부터 정수리까지 높이, 좌우 반경, 등과 가슴의 깊이입니다. 목과 등이 하나의 곡면을 이룹니다. */
const PROFILE = [
  [0.002, 0, -0.016, -0.016],
  [0.014, 0.107, -0.137, 0.108],
  [0.046, 0.178, -0.219, 0.19],
  [0.103, 0.23, -0.283, 0.258],
  [0.175, 0.269, -0.341, 0.312],
  [0.252, 0.283, -0.369, 0.349],
  [0.326, 0.279, -0.346, 0.36],
  [0.4, 0.261, -0.281, 0.358],
  [0.464, 0.236, -0.202, 0.347],
  [0.523, 0.214, -0.139, 0.342],
  [0.576, 0.197, -0.098, 0.332],
  [0.625, 0.169, -0.055, 0.308],
  [0.663, 0.129, -0.006, 0.266],
  [0.69, 0.073, 0.057, 0.208],
  [0.701, 0, 0.133, 0.133],
] as const;

/** 높이별 타원을 잇습니다. 등은 파랗고 가슴 쪽으로 밝아지다 부리 밑에서 크림색으로 바뀝니다. */
const plumage = () => {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  const sides = 24;
  PROFILE.forEach(([y, width, back, front], row) => {
    const prev = PROFILE[Math.max(0, row - 1)];
    const next = PROFILE[Math.min(PROFILE.length - 1, row + 1)];
    const depth = (front - back) / 2;
    for (let i = 0; i < sides; i++) {
      const angle = (i * Math.PI * 2) / sides;
      const s = Math.sin(angle),
        c = Math.cos(angle);
      const z = back + depth * (1 + c);
      positions.push(width * s, y, z);
      const dx = (next[1] - prev[1]) * s;
      const dz = ((next[2] - prev[2]) * (1 - c) + (next[3] - prev[3]) * (1 + c)) / 2;
      const dy = next[0] - prev[0];
      if (!width) normals.push(0, row === 0 ? -1 : 1, 0);
      else normals.push(depth * s * dy, -depth * s * dx - width * c * dz, width * c * dy);
      const sky = Math.min(1, Math.max(0, 0.25 + y * 0.92 + z * 0.94));
      const cream = Math.min(1, Math.max(0, (z - 1.24 * y + 0.35) * 14));
      const blue = [49 + 104 * sky, 99 + 110 * sky, 184 + 71 * sky];
      const ivory = [255, 239 + 14 * sky, 208 + 28 * sky];
      colors.push(...blue.map((v, channel) => Math.round(v + (ivory[channel] - v) * cream)), 0);
      if (row === PROFILE.length - 1) continue;
      const a = row * sides + i;
      const b = row * sides + ((i + 1) % sides);
      if (row > 0) indices.push(a, b, a + sides);
      if (row < PROFILE.length - 2) indices.push(b, b + sides, a + sides);
    }
  });
  return { positions, normals, indices, colors };
};

/** 세 장의 꼬리깃을 부채처럼 펴고, 겹쳐 접은 날개 끝에는 흰 띠를 둡니다. */
const drawBody = ({ add, data }: ReturnType<typeof createShapeData>) => {
  const skin = plumage();
  add(skin, { color: '#ffffff' });
  data.colors.splice(0, skin.colors.length, ...skin.colors);
  for (const layer of [-1, 0, 1]) {
    add(ball(1, 8), {
      at: [0, 0.35 + 0.048 * layer, -0.417 + 0.017 * layer],
      turn: [34 + layer * 15, 0, 0],
      scale: [0.093, 0.055, 0.214],
      color: layer === 1 ? '#4163ae' : layer === 0 ? '#3658a2' : '#304d91',
    });
  }
  for (const side of [-1, 1]) {
    /** 등의 굴곡을 따라 접은 깃입니다. 끝은 안쪽으로 휘어 몸에 붙습니다. */
    const feather = (
      x: number,
      y: number,
      z: number,
      height: number,
      length: number,
      color: string,
      tilt: number,
    ) => {
      const shape = ball(1, 7);
      for (let index = 0; index < shape.positions.length; index += 3) {
        const bend = 1.3 * side * shape.positions[index + 2];
        shape.positions[index] -= bend * shape.positions[index + 2];
        shape.normals[index + 2] += 2 * bend * shape.normals[index];
      }
      add(shape, {
        at: [side * x, y, z],
        turn: [tilt, side * 6, 0],
        scale: [0.043, height, length],
        color,
      });
    };
    feather(0.27, 0.248, -0.098, 0.084, 0.232, '#345caf', -30);
    feather(0.298, 0.306, -0.092, 0.072, 0.218, '#4678d6', -24);
    feather(0.291, 0.302, 0.039, 0.064, 0.14, '#4d7fd9', -47);
    feather(0.315, 0.361, -0.051, 0.073, 0.18, '#6190e7', -28);
    feather(0.296, 0.362, 0.051, 0.066, 0.117, '#6190e7', -43);
    // 흰 띠도 윗깃과 같은 곡률로 휘어 정면에서 끝이 뜨지 않게 합니다.
    const stripe = ball(1, 6);
    for (let i = 0; i < stripe.positions.length; i += 3) {
      stripe.positions[i] -= side * 2.3 * stripe.positions[i + 2] ** 2;
    }
    add(stripe, {
      at: [side * 0.353, 0.38, -0.055],
      turn: [-25, side * 6, 0],
      scale: [0.011, 0.014, 0.093],
      color: '#fff6df',
    });
  }
  add(bill(true), {
    at: [0, 0.557, 0.361],
    scale: [0.82, 0.78, 0.88],
    turn: [73, 0, 0],
    color: '#ffa42d',
  });
};

/** 입 안쪽을 납작하게 눌러 맞물리게 한 뒤, 부리 끝은 바깥쪽으로 살짝 벌립니다. */
const bill = (upper: boolean) => {
  const shape = cone(0.074, 0.007, 0.144);
  for (let i = 2; i < shape.positions.length; i += 3) {
    if (upper ? shape.positions[i] > 0 : shape.positions[i] < 0) {
      shape.positions[i] *= 0.08;
      shape.normals[i] /= 0.08;
    }
  }
  return shape;
};

/** 눈동자와 흰 반짝임을 같이 눌러 한 번에 눈을 감습니다. */
const drawEyes = ({ add }: ReturnType<typeof createShapeData>) => {
  for (const side of [-1, 1]) {
    add(ball(1, 7), {
      at: [side * 0.153, 0, 0.268],
      scale: [0.036, 0.037, 0.018],
      turn: [0, side * 45, 0],
      color: '#37241e',
    });
    add(ball(0.01, 5), { at: [side * 0.163, 0.014, 0.28], color: '#ffffff' });
  }
};

/** 몸통을 기울여도 두 발은 지붕 위에 고정합니다. */
const drawFeet = ({ add }: ReturnType<typeof createShapeData>) => {
  const { x, y, scale } = BOARD_PERCH;
  for (const side of [-1, 1]) {
    for (const toe of [-1, 0, 1]) {
      add(ball(1, 4), {
        at: [
          x + scale * (0.055 + side * 0.053 + toe * 0.01),
          y + scale * 0.035,
          -(side * 0.094 + toe * 0.027) * scale,
        ],
        scale: [0.025 * scale, 0.041 * scale, (toe === 0 ? 0.094 : 0.085) * scale],
        turn: [6, 66 + side * 9 + toe * 4, 0],
        color: '#ef9f42',
      });
    }
  }
};

/** 게시판의 실제 지붕이 도착하면 그 위에 새를 올립니다. */
export const createBoardBird = (app: AppBase, material: Material) => {
  const board = VILLAGE_PLACES.find(place => place.id === 'board')!;
  /** 한 축을 중심으로 움직이는 부품을 묶어 마을의 공용 재질로 그립니다. */
  const part = (
    parent: Entity,
    name: string,
    draw: (batch: ReturnType<typeof createShapeData>) => void,
    shadow = true,
  ) => {
    const batch = createShapeData();
    draw(batch);
    const node = new Entity(name, app);
    node.addComponent('render', {
      castShadows: shadow,
      meshInstances: [new MeshInstance(buildShapeMesh(app.graphicsDevice, batch.data), material)],
    });
    parent.addChild(node);
    return node;
  };
  const feet = part(app.root, 'bird-feet', drawFeet);
  feet.setPosition(board.x, board.floor, board.z);
  const body = part(app.root, 'board-bird', drawBody);
  body.setPosition(board.x + BOARD_PERCH.x, board.floor + BOARD_PERCH.y + 0.014, board.z);
  const eyes = part(body, 'bird-eyes', drawEyes, false);
  eyes.setLocalPosition(0, 0.544, 0);
  const beak = part(
    body,
    'bird-beak',
    ({ add }) => {
      add(bill(false), {
        at: [0, 0.014, 0.055],
        scale: [0.76, 0.74, 0.74],
        turn: [75, 0, 0],
        color: '#e67224',
      });
    },
    false,
  );
  beak.setLocalPosition(0, 0.537, 0.304);
  const { scale } = BOARD_PERCH;
  // 몸통의 원점은 발밑입니다. 몸 한가운데에서 가장 먼 꼬리깃까지 포함합니다.
  const bounds = new BoundingSphere(body.getPosition().clone(), 0.7 * scale);
  bounds.center.y += 0.35 * scale;
  /** 시야에서 벗어나면 몸통과 자식 부품, 그림자를 함께 끕니다. */
  const setVisible = (visible: boolean) => {
    feet.enabled = visible;
    body.enabled = visible;
  };

  /** 일시 정지 중에 처음 화면에 들어와도 평소와 같은 크기와 방향이 되도록 생성할 때 기본 자세를 잡습니다. */
  const applyPose = (pose: ReturnType<typeof boardBirdPose>) => {
    body.setLocalScale(scale, scale * pose.breath, scale);
    body.setLocalEulerAngles(pose.pitch, pose.yaw, pose.roll);
    eyes.setLocalScale(1, pose.eyes, 1);
    beak.setLocalEulerAngles(pose.beak, 0, 0);
  };
  applyPose(boardBirdPose(0, 0, false));

  let seconds = 0;
  let inReducedPose = true;
  /** 보이는 동안만 시간을 쌓고, 다시 보이는 순간에는 지금 재생 중인 새소리를 읽습니다. */
  const update = (
    delta: number,
    reduced: boolean,
    evening: boolean,
    readLevel: () => number | null,
  ) => {
    if (!body.enabled || (reduced && inReducedPose)) return;
    inReducedPose = reduced;
    seconds = reduced ? 0 : seconds + Math.min(0.1, delta);
    applyPose(boardBirdPose(seconds, reduced || evening ? null : readLevel(), evening, reduced));
  };

  return { bounds, setVisible, update };
};
