import { type AppBase, type Entity, Vec2, Vec3 } from 'playcanvas';

import type { Portrait } from '@/entities/scene/model/portrait';

/** 걷던 자리를 중심으로 카메라를 당기고 편집이 끝나면 이전 시점과 캐릭터를 복원합니다.
 * 마을과 실내의 카메라는 화면 전체를 그립니다. 편집기에서 캐릭터가 차지하는 영역만큼
 * 투영 중심을 옮겨 가로 화면에서는 왼쪽, 세로 화면에서는 위쪽에 발이 놓이게 합니다.
 */
export const createPortraitCamera = (
  app: AppBase,
  canvas: HTMLCanvasElement,
  camera: Entity,
  walker: { x: number; y: number; z: number },
  sky?: Entity,
  subject?: Entity,
) => {
  const lens = camera.camera!;
  const snapshot = () => {
    const figure = subject ? null : (app.root.findByName('walker') as Entity | null);
    const position = camera.getPosition().clone();
    const direction = position.clone().sub(new Vec3(walker.x, walker.y, walker.z));
    direction.y = 0;
    if (direction.lengthSq() < 0.0001) direction.set(0, 0, 1);
    direction.normalize();
    return {
      figure,
      visible: figure?.enabled,
      scale: (subject ?? figure)?.getLocalScale().y ?? 1,
      position,
      direction,
      rotation: camera.getRotation().clone(),
      fov: lens.fov,
      offset: lens.projectionOffset.clone(),
      start: performance.now(),
      calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  };
  let saved: ReturnType<typeof snapshot> | undefined;
  let last: Portrait['frame'];
  let initialized = false;
  const offset = new Vec2();
  return (portrait?: Portrait) => {
    const frame = portrait?.frame;
    // 새 주소로 바로 들어와도 장면이 원래 카메라와 걷는 모델을 한 번 배치한 다음 시작합니다.
    if (!initialized) {
      initialized = true;
      return false;
    }
    if (!frame) {
      if (saved) {
        const { figure, visible, position, rotation, fov, offset } = saved;
        if (figure) figure.enabled = !!visible;
        camera.setPosition(position);
        camera.setRotation(rotation);
        sky?.setPosition(position);
        lens.fov = fov;
        lens.projectionOffset = offset;
        saved = undefined;
        last = undefined;
        app.renderNextFrame = true;
      }
      return false;
    }
    if (last === frame) return true;
    saved ??= snapshot();
    const { bounds, height, cy, zoom } = frame;
    const { figure, scale, direction } = saved;
    if (figure) figure.enabled = false;
    const scene = canvas.getBoundingClientRect();
    const p = saved.calm ? 1 : Math.min(1, (performance.now() - saved.start) / 420);
    const eased = p * p * (3 - 2 * p);
    const x = 1 - (2 * (bounds.left - scene.left) + bounds.width) / scene.width;
    const y = (2 * (bounds.top - scene.top) + bounds.height) / scene.height - 1;
    const pitch = 0.18 - zoom * 0.12;
    const distance = scale * (1.85 - 0.69 * zoom);
    const center = new Vec3(walker.x, walker.y + cy * scale, walker.z);
    const position = direction.clone().mulScalar(distance).add(center);
    position.y += Math.tan(pitch) * distance;
    const fov =
      (360 / Math.PI) * Math.atan((height * scale * scene.height) / (2 * distance * bounds.height));
    camera.setPosition(position);
    camera.lookAt(center);
    if (p < 1) {
      camera.setPosition(position.lerp(saved.position, position, eased));
      camera.setRotation(
        camera.getRotation().clone().slerp(saved.rotation, camera.getRotation(), eased),
      );
    }
    sky?.setPosition(camera.getPosition());
    lens.fov = saved.fov + (fov - saved.fov) * eased;
    lens.projectionOffset = offset.set(x * eased, y * eased);
    app.renderNextFrame = true;
    // 편집 모델이 갑자기 커지지 않게 실제 카메라가 본 발 위치와 키를 따릅니다.
    const layer = frame.layer;
    if (p === 1) {
      layer?.style.setProperty('--portrait-transform', 'none');
      last = frame;
    } else if (layer) {
      app.once('postrender', () => {
        const foot = lens.worldToScreen(new Vec3(walker.x, walker.y, walker.z));
        const head = lens.worldToScreen(new Vec3(walker.x, walker.y + scale, walker.z));
        const dx = ((foot.x + scene.left - bounds.left) / bounds.width - 0.5) * 100;
        const dy = ((foot.y + scene.top - bounds.top) / bounds.height - 0.84) * 100;
        const size = Math.max(0.05, ((foot.y - head.y) * height) / bounds.height);
        const weight = 1 - eased ** 8;
        layer.style.setProperty(
          '--portrait-transform',
          `translate(${dx * weight}%,${dy * weight}%) scale(${1 + (size - 1) * weight})`,
        );
      });
    }
    return true;
  };
};
