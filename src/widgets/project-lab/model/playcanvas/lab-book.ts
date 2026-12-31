import { type AppBase, type CameraComponent, Entity, type Material, Quat, Vec3 } from 'playcanvas';

import { loop, panel } from '@/entities/walker/model/playcanvas/room-binder';
import { deskBatch, mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import { DESKTOP } from '@/widgets/project-lab/model/lab-walk';
import {
  NOTEBOOK,
  type NotebookPage,
  notebookScale,
} from '@/widgets/project-lab/model/notebook-page';
import { createSpread } from '@/widgets/project-lab/model/playcanvas/lab-paper';

/** 단면과 접힌 책등을 포함한 실제 수첩을 책상 좌표에 올립니다. */
const makeCover = (app: AppBase, desk: Entity, material: Material) => {
  const pages = deskBatch(DESKTOP.scale);
  const { coverWidth, coverHeight, pageWidth, pageHeight } = NOTEBOOK;
  const turn = [-90, 0, 0] as const;
  pages.add(panel(coverWidth, coverHeight, 0.068, 0.214), { turn, color: '#89462d' });
  const ring = loop(0.09, 0.016, 6, -90, 90, 4);
  for (const z of [-0.66, -0.23, 0.23, 0.66]) {
    pages.add(ring, { at: [0, 0.284, z], turn, color: '#e9a440', finish: 'brass' });
  }
  for (const side of [-1, 1]) {
    const x = side * (pageWidth / 2 + 0.009);
    pages.block([x, 0.181, 0], [pageWidth + 0.01, 0.135, pageHeight + 0.042], '#d7b78c', 0.038);
    pages.block([x, 0.25, 0], [pageWidth + 0.02, 0.062, pageHeight + 0.048], '#fff3d9', 0.026);
  }
  return mountPart(app, desk, 'field-notes', pages.build(app.graphicsDevice), material);
};

/** 시작과 도착에서 속도를 0으로 둡니다. 중간에 닫아도 제자리로 이어집니다. */
const ease = (t: number) => t * t * (3 - 2 * t);

/** 책상에 있던 한 권을 카메라 앞으로 옮깁니다. 책장은 새 글을 받을 때만 다시 인쇄합니다. */
export const createLabBook = (
  app: AppBase,
  deskRoot: Entity,
  material: Material,
  requestRender: () => void,
) => {
  const cover = makeCover(app, deskRoot, material);
  const homeScale = 2.19 / NOTEBOOK.coverWidth;
  const home = new Vec3(3.55, 0, 1.44);
  const flat = new Quat().setFromEulerAngles(0, -6, 0);
  const upright = new Quat().setFromEulerAngles(90, 0, 0);
  const position = new Vec3(),
    rotation = new Quat();
  cover.setLocalPosition(home);
  cover.setLocalRotation(flat);
  cover.setLocalScale(homeScale, homeScale, homeScale);
  /** 넘기기 전까지는 한 펼침면만 GPU에 둡니다. */
  const makeSpread = () => {
    const root = new Entity('notebook-spread', app);
    cover.addChild(root);
    return { root, ...createSpread(app, root, requestRender) };
  };
  let shown = makeSpread();
  shown.print(null);
  let spare: ReturnType<typeof makeSpread> | null = null;
  let page: NotebookPage | null = null;
  let deskBrightness = 1;
  /** 펼쳐 읽는 동안은 글의 명암을 유지하고 내려놓을 때 책상 조명을 따릅니다. */
  const setDeskBrightness = (value: number) => {
    if (deskBrightness === value) return;
    deskBrightness = value;
    if (!page) shown.setBrightness(value);
  };
  let forward = true,
    turn = 1,
    lift = 0;

  /** 펼침면의 화면 비율은 시야각이나 화면 너비가 달라져도 일정하게 유지합니다. */
  const pose = (camera: CameraComponent, aspect: number, fov: number) => {
    if (lift === 0) {
      cover.setLocalPosition(home);
      cover.setLocalRotation(flat);
      cover.setLocalScale(homeScale, homeScale, homeScale);
      return;
    }
    const t = ease(lift);
    const distance = 0.86;
    const height = 2 * distance * Math.tan((fov * Math.PI) / 360);
    const scale = height * notebookScale(aspect);
    const eye = camera.entity;
    const offset = aspect <= NOTEBOOK.singleAspect ? (scale * NOTEBOOK.pageWidth) / 2 : 0;
    position.set(offset, NOTEBOOK.liftRatio * height, -distance - 0.286 * scale);
    eye.getRotation().transformVector(position, position);
    position.add(eye.getPosition());
    const targetScale = scale / deskRoot.getWorldTransform().getScale().x;
    const origin = deskRoot.getWorldTransform().transformPoint(home);
    // 원근 투영 뒤에도 일정하게 가까워지도록 눈에서 더 먼 쪽에 더 긴 경로를 배분합니다.
    const depth = origin.distance(eye.getPosition());
    const weight = (t * depth) / (t * depth + (1 - t) * distance);
    const size = homeScale + weight * (targetScale - homeScale);
    position.lerp(origin, position, weight);
    position.y += 0.42 * Math.sin(Math.PI * weight);
    rotation.mul2(eye.getRotation(), upright);
    rotation.slerp(flat, rotation, weight);
    cover.setPosition(position);
    cover.setRotation(rotation);
    cover.setLocalScale(size, size, size);
  };

  /** 넘기던 중 새 글을 골라도 두 장만 사용해 직전 펼침면부터 이어갑니다. */
  const change = (next: NotebookPage | null, reduced: boolean) => {
    // 같은 장에서 글이 채워지거나 형광펜만 옮겨 가면, 넘기던 책장은 그대로 두고 다시 인쇄합니다.
    if (page && next && page.index === next.index) {
      page = next;
      shown.print(next);
      return;
    }
    const animate =
      !reduced && lift > 0.5 && page !== null && next !== null && page.index !== next.index;
    if (animate) {
      forward = next.index > (page?.index ?? 0);
      const target = spare ?? makeSpread();
      spare = shown;
      shown = target;
      shown.root.enabled = true;
      turn = 0;
    } else {
      turn = 1;
      if (spare) spare.root.enabled = false;
    }
    shown.left.bend(1);
    shown.right.bend(0);
    if (spare?.root.enabled) {
      spare.left.bend(1);
      spare.right.bend(0);
    }
    page = next;
    shown.setBrightness(next ? 1 : deskBrightness);
    shown.print(next);
  };

  /** 화면의 실제 세로 시야각을 사용합니다. 움직이는 동안에만 다음 프레임이 필요합니다. */
  const update = (
    dt: number,
    camera: CameraComponent,
    aspect: number,
    reading: boolean,
    next: NotebookPage | null,
    reduced: boolean,
    fov: number,
  ): 'lift' | 'turn' | 'idle' => {
    const goal = reading ? 1 : 0;
    if (!reading && lift === 0 && turn === 1) return 'idle';
    lift = reduced ? goal : Math.max(0, Math.min(1, lift + (reading ? dt / 0.58 : -dt / 0.43)));
    pose(camera, aspect, fov);
    if (reading && next !== page) change(next, reduced);
    if (spare && turn < 1) {
      turn = reduced ? 1 : Math.min(1, turn + dt / 0.43);
      const angle = ease(forward ? turn : 1 - turn);
      (forward ? spare.right : spare.left).bend(angle, turn < 1);
      (forward ? shown.left : shown.right).bend(angle, turn < 1);
      if (turn === 1) spare.root.enabled = false;
    }
    // 책상에 완전히 닿을 때만 돌아갑니다. 늦게 도착한 썸네일도 이때 무효가 됩니다.
    if (!reading && lift === 0 && turn === 1 && page) {
      page = null;
      shown.setBrightness(deskBrightness);
      shown.print(null);
    }
    return lift !== goal ? 'lift' : turn < 1 ? 'turn' : 'idle';
  };
  return { update, setDeskBrightness };
};
