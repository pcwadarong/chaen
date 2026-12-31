import * as THREE from 'three';

import { createWardrobe } from '@/entities/character/lib/closet-rig';
import type { Look } from '@/entities/character/model/closet';
import { type Portrait, portraitFrame } from '@/entities/scene/model/portrait';

export type ClosetScene = ReturnType<typeof createClosetScene>;

/** 편집기를 연 동안에만 베이스와 최근 착장을 유지합니다. 늦게 도착한 의상은 현재 선택을 덮어쓰지 않습니다. */
export const createClosetScene = (canvas: HTMLCanvasElement, portrait: Portrait) => {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 8);
  const wardrobe = createWardrobe();
  scene.add(wardrobe.scene);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let disposed = false,
    ready = false,
    frame = 0,
    yaw = 0,
    zoom = 0,
    zoomFrom = 0,
    zoomTarget = 0,
    zoomStart = 0,
    aspect = 1,
    waveAt = -Infinity;
  const layer = canvas.parentElement!;
  const viewport = layer.parentElement!;
  let bounds = viewport.getBoundingClientRect();
  scene.add(new THREE.HemisphereLight(0xfffafa, 0xe3e1ff, 1.43));
  const key = new THREE.DirectionalLight(0xfff9f5, 2.65);
  const fill = new THREE.DirectionalLight(0xcce1ff, 1.33);
  key.position.set(4, 6, 5);
  fill.position.set(-4, 2, -4);
  scene.add(key, fill);

  // 기기를 가만히 두었을 때는 숨쉬기와 눈 깜빡임만 보이므로 초당 약 30번이면 충분합니다.
  let previous = 0;
  const animate = (timestamp: number) => {
    if (timestamp - previous < 32) {
      frame = requestAnimationFrame(animate);
      return;
    }
    previous = timestamp;
    draw();
  };

  /** 전신은 발을 광장에 고정하고 얼굴을 확대할 때는 눈높이를 중심으로 돌립니다. */
  const draw = () => {
    cancelAnimationFrame(frame);
    if (disposed || !ready || document.hidden) return;
    const now = performance.now() / 1000;
    const waving = now - waveAt < wardrobe.waveLength;
    const time = waving ? now - waveAt : reduced.matches ? 0 : now;
    wardrobe.pose(waving ? 'wave' : 'idle', time);
    // 같은 보간값으로 전경과 원경의 배율을 바꾸되 멀리 있는 마을은 조금 더 천천히 다가온다.
    if (zoom !== zoomTarget) {
      const progress = reduced.matches ? 1 : THREE.MathUtils.smoothstep(now - zoomStart, 0, 0.36);
      zoom = THREE.MathUtils.lerp(zoomFrom, zoomTarget, progress);
    }
    if (portrait.frame?.zoom !== zoom || portrait.frame?.bounds !== bounds)
      portrait.frame = portraitFrame(bounds, zoom, layer);
    const { height, cy } = portrait.frame;
    camera.left = (-height * aspect) / 2;
    camera.right = -camera.left;
    camera.top = height / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    camera.position.set(Math.sin(yaw) * 2, cy, Math.cos(yaw) * 2);
    camera.lookAt(0, cy, 0);
    renderer.render(scene, camera);
    if (zoom !== zoomTarget) frame = requestAnimationFrame(draw);
    else if (waving || !reduced.matches) frame = requestAnimationFrame(animate);
  };
  /** DPR을 제한하고 모바일 회전 시에도 종횡비를 유지합니다. */
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    bounds = viewport.getBoundingClientRect();
    aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  document.addEventListener('visibilitychange', draw);
  reduced.addEventListener('change', draw);
  return {
    apply: async (look: Look) => {
      await wardrobe.apply(look);
      ready = true;
      draw();
    },
    rotate: (angle: number) => {
      yaw += angle;
      draw();
    },
    focus: (face: boolean) => {
      zoomFrom = zoom;
      zoomTarget = Number(face);
      zoomStart = performance.now() / 1000;
      draw();
    },
    wave: () => {
      waveAt = performance.now() / 1000;
      draw();
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', draw);
      reduced.removeEventListener('change', draw);
      wardrobe.dispose();
      portrait.frame = undefined;
      renderer.dispose();
    },
  };
};
