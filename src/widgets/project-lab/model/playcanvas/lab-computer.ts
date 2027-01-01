import { type AppBase, Color, type Entity, type Material, StandardMaterial } from 'playcanvas';

import { monitorThumbnailUrl } from '@/entities/project/lib/monitor-thumbnail';
import type { ProjectListItem } from '@/entities/project/model/types';
import {
  createDecal,
  type DeskBatch,
  deskBatch,
  mountPart,
} from '@/entities/walker/model/playcanvas/room-parts';
import { ball, post } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  createDiskMotion,
  DISK_RACK,
  DISK_SCALE,
  diskLayout,
  diskPose,
  RACK_CENTER,
} from '@/widgets/project-lab/model/disk-motion';
import { DESKTOP } from '@/widgets/project-lab/model/lab-walk';
import {
  DISK_INKS,
  drawDiskLabel,
  drawMonitor,
} from '@/widgets/project-lab/model/playcanvas/lab-art';
import { createMonitorCovers } from '@/widgets/project-lab/model/playcanvas/monitor-cover';

const IVORY = '#f3daaf';
const EDGE = '#bf9464';
const DEG = 180 / Math.PI;

/** 본체를 상하와 좌우로 나눠 디스켓이 드라이브 끝까지 들어갈 통로를 냅니다. */
const addComputer = ({ block, add }: DeskBatch) => {
  block([0, 0.08, -0.928], [3.81, 0.16, 2.464], '#805034', 0.068, true);
  block([0, 0.239, -0.922], [3.71, 0.2, 2.346], '#ddba88', 0.072);
  block([0, 0.44, -0.86], [3.5, 0.2, 1.96], '#412c22', 0.06);
  block([0, 0.8, -0.88], [3.75, 0.73, 2.12], IVORY, 0.046);
  const opening = 1.56 * DISK_SCALE;
  const cheek = (3.75 - opening) / 2;
  block([0, 1.17, -0.48], [opening, 0.009, 1.32], '#291b13', 0.002);
  block([0, 1.285, -0.48], [opening, 0.009, 1.32], '#291b13', 0.002);
  block([0, 1.464, -0.88], [3.75, 0.35, 2.12], IVORY, 0.043);
  block([0, 1.219, -1.57], [3.7, 0.28, 0.72], '#241918');
  for (const side of [-1, 1])
    block([(side * (opening + cheek)) / 2, 1.227, -0.83], [cheek, 0.29, 2.02], IVORY, 0.027);
  block([0, 1.221, -1.16], [1.54, 0.14, 0.08], '#130d0a');
  for (let i = 0; i < 9; i += 1)
    block([-1.53 + i * 0.128, 0.79, 0.188], [0.067, 0.25, 0.029], '#8a6448', 0.013);
  block([1.285, 0.87, 0.192], [0.56, 0.365, 0.08], EDGE, 0.055);

  block([0, 1.675, -0.92], [3.31, 0.15, 1.77], EDGE, 0.06);
  block([0, 3.046, -1.18], [3.26, 2.5, 2.1], '#ddb589', 0.32);
  block([0, 3.08, -0.44], [3.76, 2.8, 1.14], IVORY, 0.26);
  block([0, 3.195, 0.072], [3.34, 2.21, 0.22], '#b68c63', 0.109);
  block([0, 3.195, 0.123], [3.22, 2.09, 0.18], '#253530', 0.089);
  for (let i = 0; i < 3; i += 1)
    add(post(0.071, 0.09, 14), {
      at: [1.02 + i * 0.24, 1.965, 0.15],
      turn: [90, 0, 0],
      color: i === 2 ? '#f3ba5c' : EDGE,
    });
  for (let i = 0; i < 9; i += 1)
    block([-0.88 + i * 0.22, 4.294, -1.67], [0.076, 0.018, 0.41], '#9c704c', 0.006);
};

/** 책상 메시 끝에 앞턱부터 뒷줄 순으로 붙여, 한 번에 필요한 단까지만 그립니다. */
const addTray = ({ block, add, indexCount }: DeskBatch) => {
  const counts = [indexCount()];
  const { x: center } = RACK_CENTER;
  const s = DISK_SCALE;
  const front = DISK_RACK[DISK_RACK.length - 1].z + 0.38 * s;
  block([center, 0.22 * s, front], [2.97 * s, 0.44 * s, 0.16 * s], '#a05a31', 0.048 * s, true);
  block(
    [center, 0.1 * s, front + 0.067 * s],
    [3 * s, 0.14 * s, 0.114 * s],
    '#804525',
    0.032 * s,
    true,
  );
  for (const side of [-1, 1])
    add(ball(0.043 * s, 7), {
      at: [center + side * 1.34 * s, 0.295 * s, front + 0.08 * s],
      color: '#f5bd62',
      finish: 'brass',
    });
  for (let i = DISK_RACK.length - 2; i >= 0; i -= 2) {
    const { y, z } = DISK_RACK[i];
    const h = y - 0.65 * s;
    block([center, h / 2, z], [2.92 * s, h, 0.86 * s], '#8a4e2d', 0.03 * s, true);
    block(
      [center, h + 0.23 * s, z - 0.28 * s],
      [2.89 * s, 0.53 * s, 0.108 * s],
      '#9d5c35',
      0.036 * s,
      true,
    );
    for (const side of [-1, 0, 1]) {
      block(
        [center + side * 1.42 * s, h + 0.15 * s, z],
        [0.08 * s, 0.36 * s, 0.854 * s],
        '#ae653b',
        0.027 * s,
        true,
      );
    }
    counts.push(indexCount());
  }
  return counts;
};

/** 금속 셔터와 잠금 홈은 본체와 같은 메시에, 갈아 끼우는 종이 라벨만 별도 그림판에 담습니다. */
const createDisk = (app: AppBase, parent: Entity, material: Material, index: number) => {
  const batch = deskBatch(DESKTOP.scale);
  const { block } = batch;
  block([0, 0, 0], [1.325, 1.36, 0.067], DISK_INKS[index], 0.029);
  block([0, 0.392, 0.033], [0.937, 0.573, 0.017], '#39342c', 0.008);
  const metal = '#d8d3bf';
  block([-0.143, 0.408, 0.042], [0.565, 0.538, 0.011], metal, undefined, 'iron');
  block([0.374, 0.408, 0.042], [0.132, 0.538, 0.011], metal, undefined, 'iron');
  block([0.227, 0.177, 0.042], [0.165, 0.076, 0.011], metal, undefined, 'iron');
  block([0.227, 0.633, 0.042], [0.165, 0.088, 0.011], metal, undefined, 'iron');
  for (const side of [-1, 1])
    block([side * 0.577, -0.54, 0.034], [0.085, 0.097, 0.012], '#412c22', 0.005);
  const disk = mountPart(app, parent, 'disk-' + index, batch.build(app.graphicsDevice), material);
  disk.setLocalScale(DISK_SCALE, DISK_SCALE, DISK_SCALE);
  const label = createDecal(app, disk, 'label', [0, -0.433, 0.04], 1.13, 0.36, 512);
  label.entity.setLocalEulerAngles(0, 0, 180);
  let lastTitle: string | undefined;
  let lastProgress = -1;
  let lastSlot = -1;
  disk.enabled = false;
  /** 디스크가 움직이거나 꽂힌 칸이 바뀔 때만 변환을 바꾸고 번역된 제목이 달라졌을 때만 다시 그립니다. */
  return (item: ProjectListItem | undefined, slot: number, progress: number) => {
    disk.enabled = !!item;
    if (!item) return;
    if (lastTitle !== item.title) {
      lastTitle = item.title;
      label.draw(c => drawDiskLabel(c, item.title));
    }
    if (lastProgress === progress && lastSlot === slot) return;
    lastSlot = slot;
    lastProgress = progress;
    const pose = diskPose(slot, progress);
    disk.setLocalPosition(pose.x, pose.y, pose.z);
    disk.setLocalEulerAngles(pose.pitch * DEG, pose.yaw * DEG, pose.roll * DEG);
  };
};

/** 컴퓨터, 드라이브, 꽂이를 책상에 더하고 매 프레임 읽기 완료된 칸의 번호를 돌려줍니다. */
export const createLabComputer = (
  app: AppBase,
  root: Entity,
  material: Material,
  batch: DeskBatch,
) => {
  addComputer(batch);
  const trayCounts = addTray(batch);
  const desktop = batch.build(app.graphicsDevice);
  mountPart(app, root, 'desktop', desktop, material);
  const monitor = createDecal(app, root, 'monitor', [0, 3.19, 0.219], 3.12, 1.95, 768, true);
  const key = deskBatch(DESKTOP.scale);
  key.block([0, 0, 0], [0.48, 0.29, 0.123], '#ffeac6', 0.044);
  const eject = mountPart(app, root, 'eject', key.build(app.graphicsDevice), material);
  createDecal(app, eject, 'eject-mark', [0, 0, 0.064], 0.24, 0.2, 96).draw(c => {
    c.fillStyle = '#784425';
    c.beginPath();
    c.moveTo(48, 9);
    c.lineTo(87, 49);
    c.lineTo(9, 49);
    c.fill();
    c.fillRect(9, 58, 78, 11);
  });
  const led = new StandardMaterial();
  led.useLighting = false;
  led.diffuse = new Color(0, 0, 0);
  const bulb = deskBatch(DESKTOP.scale);
  bulb.block([0.79, 0.85, 0.194], [0.16, 0.067, 0.04], '#ffffff');
  mountPart(app, root, 'drive-light', bulb.build(app.graphicsDevice), led, false).once(
    'destroy',
    () => led.destroy(),
  );

  const disks: ReturnType<typeof createDisk>[] = [];
  const motion = createDiskMotion();
  let lamp = '';
  let chosen: ProjectListItem | undefined;
  let openLabel = '';
  let previousSlot = -2;
  let previousItem: ProjectListItem | undefined;
  const covers = createMonitorCovers(cover => {
    if (!previousItem) return;
    monitor.draw(c => drawMonitor(c, openLabel, false, cover));
    app.renderNextFrame = true;
  });
  root.once('destroy', covers.dispose);
  let wasBusy = false;
  let pressed: boolean | undefined;
  /** 동작이 끝나기 전에는 새 프로젝트가 화면에 미리 나타나지 않습니다. */
  return (
    dt: number,
    items: readonly ProjectListItem[],
    selected: number,
    reducedMotion: boolean,
    label: string,
  ) => {
    const { index, progress, loaded, loading, ejecting } = motion.step(
      dt,
      items,
      selected,
      reducedMotion,
    );
    const { rows, slots } = diskLayout(items.length);
    if (desktop.primitive[0].count !== trayCounts[rows])
      desktop.primitive[0].count = trayCounts[rows];
    // 보이는 칸에만 메시와 라벨 그림판을 할당합니다. 묶음을 바꾸면 이미 만든 칸부터 재사용합니다.
    while (disks.length < slots.length) disks.push(createDisk(app, root, material, disks.length));
    disks.forEach((place, i) => place(items[i], slots[i], index === i ? progress : 0));
    const down = ejecting && progress > 0.88;
    if (down !== pressed) {
      eject.setLocalPosition(1.285, 0.87, down ? 0.194 : 0.244);
      pressed = down;
    }
    const light =
      loading || ejecting
        ? Math.floor(progress * 12) % 2
          ? '#ffcb36'
          : '#c08627'
        : loaded >= 0
          ? '#76ff88'
          : '#63785a';
    if (light !== lamp) {
      lamp = light;
      led.emissive = new Color().fromString(lamp);
      led.update();
    }
    // 삽입 동작 중에 이미지를 받아도 모니터에는 다 꽂힌 프로젝트만 표시합니다.
    if (chosen !== items[selected]) {
      chosen = items[selected];
      covers.select(chosen ? monitorThumbnailUrl(chosen.thumbnail_url) : null);
    }
    const item = items[loaded];
    const busy = loading && progress > 0.9;
    if (
      previousSlot !== loaded ||
      previousItem !== item ||
      wasBusy !== busy ||
      openLabel !== label
    ) {
      openLabel = label;
      previousItem = item;
      previousSlot = loaded;
      wasBusy = busy;
      const cover = item ? covers.current : null;
      monitor.draw(c => drawMonitor(c, item && openLabel, busy, cover));
    }
    return { loaded, moving: loading || ejecting };
  };
};
