import type { AppBase, Entity, Material, RenderComponent } from 'playcanvas';

import { createRabbitJourney } from '@/widgets/village/model/village-guide';

/** 한 장의 스킨에 연결된 뼈를 움직여 네 발로 뛰고, 마지막 도약에 맞춰 사무실 문을 엽니다. */
export const createGuideRabbit = (
  app: AppBase,
  root: Entity,
  material: Material,
  ground: Material,
) => {
  const hinge = app.root.findByName('office-hinge');
  const mesh = (root.findComponent('render') as RenderComponent).meshInstances[0];
  // 정점 색의 알파에 눈의 유리와 털·나비넥타이의 천 마감이 들어 있습니다.
  mesh.material = material;
  root.name = 'guide-rabbit';
  // 발바닥을 원점으로 두고 몸과 뼈대를 함께 줄여 문턱과 착지점은 유지합니다.
  root.setLocalScale(0.92, 0.92, 0.92);
  app.root.addChild(root);

  const body = root.findByName('Body')!;
  const head = root.findByName('Head')!;
  const tail = root.findByName('Tail')!;
  const left = root.findByName('Ear.L')!;
  const right = root.findByName('Ear.R')!;
  const legs = ['L', 'R'].map(side => ({
    front: root.findByName(`Front.${side}`)!,
    back: root.findByName(`Back.${side}`)!,
  }));
  const hip = body.getLocalPosition().clone();
  const step = createRabbitJourney();
  let time = 0;

  /** 앞발로 착지한 뒤 뒷발을 접고, 대기할 때만 고개를 갸웃거리며 귀를 쫑긋합니다. */
  return (delta: number, depart: boolean, reduced: boolean) => {
    const pose = step(delta, depart, reduced);
    // 대기 중에는 문과 그 아래의 메시를 매 프레임 다시 계산하지 않습니다.
    if (!pose || pose.doorOpen > 0) hinge?.setLocalEulerAngles(0, 43 * (pose?.doorOpen ?? 0), 0);
    if (!pose || !pose.visible) {
      ground.setParameter('uGuide', [0, 0, 0]);
      root.enabled = false;
      if (!pose) root.destroy();
      return !!pose;
    }
    if (pose.shade > 0) {
      const light = 1 - pose.shade;
      mesh.setParameter('material_diffuse', [light, light, light]);
    }
    time = reduced ? 0 : time + Math.min(delta, 0.1);
    const { x, y, z, yaw, lift, fore, rear, crouch, waiting } = pose;
    const rest = waiting && !reduced;
    const breath = rest ? 0.012 * Math.sin(time * 3.7) : 0;
    const twitch = rest ? Math.max(0, Math.sin(time * 2.35)) ** 14 : 0;
    const pitch = 18 * (rear - fore);
    ground.setParameter('uGuide', [x, z, 0.68 - 0.54 * lift]);
    root.setPosition(x, y, z);
    root.setEulerAngles(0, (yaw * 180) / Math.PI, 0);
    // 몸통 축은 뒷다리 위입니다. 앞으로 숙일 때 골반을 들어 앞발이 땅을 뚫지 않게 합니다.
    const stretch = 1 + breath - 0.14 * crouch;
    body.setLocalPosition(hip.x, hip.y * stretch + 0.006 * Math.max(0, pitch), hip.z);
    body.setLocalEulerAngles(pitch, 0, 0);
    body.setLocalScale(1, stretch, 1 + 0.07 * lift);
    for (const { front, back } of legs) {
      front.setLocalEulerAngles(-32 * fore, 0, 0);
      back.setLocalEulerAngles(37 * rear, 0, 0);
    }
    head.setLocalEulerAngles(
      -7 - 0.72 * pitch + 6 * lift,
      rest ? 9 * Math.sin(time * 1.5) : 0,
      rest ? 5 * Math.sin(time * 2) : 0,
    );
    tail.setLocalEulerAngles(14 * rear - 9 * crouch, 0, 0);
    const sweep = -28 * fore - 9 * rear + 7 * crouch;
    left.setLocalEulerAngles(sweep - 14 * twitch, 0, -6 * twitch);
    right.setLocalEulerAngles(sweep - 5 * rear, 0, 5 * lift);
    return true;
  };
};
