// @vitest-environment node
import {
  AppBase,
  AppOptions,
  Entity,
  LAYERID_WORLD,
  NullGraphicsDevice,
  RenderComponentSystem,
  StandardMaterial,
} from 'playcanvas';
import * as THREE from 'three';
import { expect, it } from 'vitest';

import { createClosetMesh } from '@/entities/character/lib/playcanvas/closet-mesh';

it.each([
  { place: '마을', layer: LAYERID_WORLD, castShadows: true, settings: undefined },
  {
    place: '실내',
    layer: 11,
    castShadows: false,
    settings: {
      layer: 11,
      castShadows: false,
      material: () => Object.assign(new StandardMaterial(), { opacity: 0.75 }),
    },
  },
])(
  '$place에서 착장을 바꿔도 피부와 옷은 같은 뼈와 장면의 조명 설정을 따라야 한다',
  ({ layer, castShadows, settings }) => {
    const canvas = {} as HTMLCanvasElement;
    const app = new AppBase(canvas);
    const options = new AppOptions();
    options.graphicsDevice = new NullGraphicsDevice(canvas);
    options.componentSystems = [RenderComponentSystem];
    app.init(options);
    const root = new Entity('walker', app);
    app.root.addChild(root);
    const avatar = createClosetMesh(app, root, settings);
    try {
      const scene = new THREE.Group();
      const bone = new THREE.Bone();
      bone.name = 'Hips';
      scene.add(bone);
      const geometry = new THREE.PlaneGeometry();
      geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(16), 4));
      geometry.setAttribute(
        'skinWeight',
        new THREE.Uint8BufferAttribute(
          [255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0],
          4,
          true,
        ),
      );
      geometry.morphAttributes.position = [
        new THREE.Int16BufferAttribute([3277, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3, true),
      ];
      const skin = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
      skin.bind(new THREE.Skeleton([bone]));
      const pants = skin.clone();
      pants.geometry = geometry.clone();
      scene.add(skin, pants);
      avatar.wear([scene]);
      const renders = root.findComponents('render');
      expect(renders).toHaveLength(2);
      const [body, bottom] = renders.map(component => component.entity.render!.meshInstances[0]);
      expect(bottom.skinInstance).toBe(body.skinInstance);
      expect(bottom.castShadows).toBe(castShadows);
      expect(bottom.receiveShadows).toBe(true);
      expect(renders[1].entity.render!.layers).toEqual([layer]);
      expect((bottom.material as StandardMaterial).opacity).toBe(settings ? 0.75 : 1);
      const material = body.material;
      skin.material.color.setRGB(0.3, 0.1, 0.4);
      avatar.wear([scene]);
      expect(body.material).toBe(material);
      expect((body.material as StandardMaterial).diffuse.clone().linear().r).toBeCloseTo(0.3);
      root.setPosition(3, 0, 5);
      bone.position.y = 0.4;
      skin.morphTargetInfluences![0] = 0.5;
      scene.updateMatrixWorld(true);
      avatar.sync();
      expect(body.skinInstance!.bones[0].getPosition().y).toBeCloseTo(0.4);
      expect(body.skinInstance!.bones[0].getPosition().x).toBeCloseTo(3);
      expect(body.morphInstance!.morph.targets[0].deltaPositions[0]).toBeCloseTo(0.1);
      expect(body.morphInstance!.getWeight(0)).toBe(0.5);
      pants.visible = false;
      geometry.setDrawRange(0, 3);
      geometry.index!.needsUpdate = true;
      avatar.wear([scene]);
      expect(root.findComponents('render')).toHaveLength(1);
      const updated = root.findComponents('render')[0].entity.render!;
      expect(updated.layers).toEqual([layer]);
      expect(updated.castShadows).toBe(castShadows);
      expect(updated.meshInstances[0].material).toBe(material);
      expect(updated.meshInstances[0].mesh!.primitive[0].count).toBe(3);
      avatar.dispose();
      expect(root.findComponents('render')).toHaveLength(0);
    } finally {
      app.destroy();
    }
  },
);
