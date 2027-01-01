/**
 * node scripts/character-closet/thumbnails.mjs
 * 편집기 모델에서 신발과 하의, 일체형 의상의 선택 이미지를 만든다.
 * --all이면 기존 얼굴, 장식, 헤어와 상의 선택 이미지도 함께 만든다.
 */
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import {
  closetModel,
  closetThumbnail,
  isOnePiece,
  parts,
} from '../../src/entities/character/model/closet.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const folder = root + 'public';

/** 로더가 사용하는 로컬 모듈과 GLB에만 접근한다. */
const routeAsset = async route => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/')
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>',
    });
  if (path === '/base.glb')
    return route.fulfill({ path: root + 'assets-src/character/wardrobe-set/base.glb' });
  const outfit = /^\/(S03|[ABCD][1-4])\.glb$/.exec(path);
  if (outfit) return route.fulfill({ path: folder + closetModel(outfit[1]).url });
  if (/^\/(build|examples\/jsm)\//.test(path))
    return route.fulfill({ path: root + 'node_modules/three' + path });
  return route.abort();
};

/** 선택한 메시들의 스키닝 이후 좌표를 카메라 평면에 투영해 여백을 정한다. */
const setup = async () => {
  const T = await import('three');
  const { GLTFLoader } = await import('/examples/jsm/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('/examples/jsm/libs/meshopt_decoder.module.js');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 8);
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(512, 512);
  scene.add(new T.HemisphereLight(0xfffafa, 0xe3e1ff, 1.43));
  for (const [color, amount, x, y, z] of [
    [0xfff9f5, 2.65, 4, 6, 5],
    [0xcce1ff, 1.33, -4, 2, -4],
  ]) {
    const light = new T.DirectionalLight(color, amount);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const face = {
    E: [
      'A_Round',
      'B_Lift',
      'C_Soft',
      'D_Dreamy',
      'E_Doe',
      'F1_Fox',
      'F2_Sleek',
      'H_Crescent',
      'J_Rest',
      'J2_FoxRest',
      'J3_Straight',
      'K_Squeeze',
    ],
    B: ['A_Round', 'B_Lift', 'C_Soft', 'Straight', 'Bold', 'Angled', 'Short', 'Fine'],
    M: ['smile', 'Quiet', 'Grin', 'Laugh', 'Cat', 'Oh', 'Pout', 'Frown'],
  };
  const base = await loader.loadAsync('/base.glb');
  // FigureBase에 합쳐진 코는 작은 별도 섬이다. 머리뼈를 따르는 큰 두 섬(얼굴과 두상)만 남긴다.
  const head = base.scene.getObjectByName('FigureBase');
  const { skinIndex, position } = head.geometry.attributes;
  const bone = head.skeleton.bones.findIndex(b => b.name === 'Head');
  const indices = head.geometry.index.array;
  const parents = Array.from({ length: position.count }, (_, i) => i);
  /** 삼각형으로 이어진 정점들의 대표 번호를 찾는다. */
  const group = i => {
    if (parents[i] !== i) parents[i] = group(parents[i]);
    return parents[i];
  };
  for (let i = 0; i < indices.length; i += 3) {
    const first = group(indices[i]);
    parents[group(indices[i + 1])] = first;
    parents[group(indices[i + 2])] = first;
  }
  const counts = new Map();
  for (let i = 0; i < position.count; i++)
    if (skinIndex.getX(i) === bone) counts.set(group(i), (counts.get(group(i)) ?? 0) + 1);
  const major = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 2);
  const kept = [];
  for (let i = 0; i < indices.length; i += 3) {
    const tri = indices.subarray(i, i + 3);
    if (major.includes(group(tri[0])) && tri.every(j => skinIndex.getX(j) === bone))
      kept.push(...tri);
  }
  if (!kept.length) throw Error('머리 메시를 찾을 수 없습니다.');
  const headVertices = new Set(kept);
  head.geometry.setIndex(kept);
  head.material = new T.MeshStandardMaterial({ color: 0xfffefa, roughness: 1, emissive: 0x808080 });
  /** 머리핀과 모자 안의 부속들도 원본 노드 이름으로 함께 찾는다. */
  const matches = (id, name) => {
    if (id === 'dress') return /^(top_|bottom_)/.test(name);
    if (id === 'top') return name.startsWith('top_');
    if (id === 'bottom') return name.startsWith('bottom_');
    if (id === 'shoe') return name.startsWith('shoes_');
    if (id[0] === 'H' && name === 'FigureBase') return true;
    if (id === 'H01') return /^Hair_(Back|Front|Sides)_Bob$/.test(name);
    if (id === 'P00') return name === 'Hairpin_Poppy';
    if (id[0] === 'H') return name === 'Hair_' + id;
    const type = id[0];
    if (type in face)
      return (
        name ===
        { E: 'Eyes_', B: 'Brows_', M: 'Mouth_' }[type] + face[type][Number(id.slice(1)) - 1]
      );
    return name.startsWith(id);
  };
  /** 미리보기의 대기 자세에서 한 파츠만 남긴다. */
  window.capture = async ({ id, outfit }) => {
    const { scene: model, animations } =
      outfit && outfit !== '00' ? await loader.loadAsync('/' + outfit + '.glb') : base;
    const mixer = new T.AnimationMixer(model);
    mixer.clipAction(animations.find(a => a.name === 'idle')).play();
    mixer.setTime(0);
    scene.add(model);
    model.updateMatrixWorld(true);
    const [yaw, pitch, fill] = outfit
      ? id === 'shoe'
        ? [35, 15, 0.88]
        : [0, 0, 0.89]
      : ({
          H: [8, 3, 0.87],
          P: [40, 12, 0.7],
          T: [20, 15, 0.84],
          M: [0, 0, 0.57],
          G: [7, 5, 0.83],
        }[id[0]] ?? [0, 0, 0.81]);
    camera.position.setFromSphericalCoords(
      2,
      ((90 - pitch) * Math.PI) / 180,
      (yaw * Math.PI) / 180,
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const bounds = new T.Box3(),
      v = new T.Vector3();
    model.traverse(obj => {
      if (!obj.isMesh) return;
      obj.visible =
        matches(id, obj.userData.name || obj.name) ||
        matches(id, obj.parent.userData.name || obj.parent.name);
      if (!obj.visible) return;
      obj.frustumCulled = false;
      obj.skeleton?.update();
      for (let i = 0; i < obj.geometry.attributes.position.count; i++) {
        if (obj === head && !headVertices.has(i)) continue;
        obj
          .getVertexPosition(i, v)
          .applyMatrix4(obj.matrixWorld)
          .applyMatrix4(camera.matrixWorldInverse);
        bounds.expandByPoint(v);
      }
    });
    if (bounds.isEmpty()) throw Error('누락된 파츠 ' + id);
    const center = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    const radius = Math.max(size.x, size.y) / fill / 2;
    camera.left = center.x - radius;
    camera.right = center.x + radius;
    camera.top = center.y + radius;
    camera.bottom = center.y - radius;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const png = renderer.domElement.toDataURL().split(',')[1];
    scene.remove(model);
    mixer.stopAllAction();
    if (model !== base.scene)
      model.traverse(obj => {
        obj.geometry?.dispose();
        obj.material?.map?.dispose();
        obj.material?.dispose();
      });
    return png;
  };
};

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.route('**/*', routeAsset);
  await page.goto('http://local.test/');
  await page.evaluate(setup);
  const all = process.argv.includes('--all');
  for (const [slot, choices] of Object.entries(parts)) {
    for (const id of choices) {
      if (id === 'none') continue;
      const dress = slot === 'top' && isOnePiece(id);
      if (!all && !dress && slot !== 'bottom' && slot !== 'shoe') continue;
      const item =
        slot === 'top' || slot === 'bottom' || slot === 'shoe'
          ? { id: dress ? 'dress' : slot, outfit: id }
          : { id };
      const file = folder + closetThumbnail(slot, id);
      await mkdir(dirname(file), { recursive: true });
      const png = Buffer.from(await page.evaluate(code => window.capture(code), item), 'base64');
      await sharp(png).resize(256).webp({ quality: 94, alphaQuality: 100 }).toFile(file);
    }
  }
} finally {
  await browser.close();
}
