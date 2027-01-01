// @vitest-environment node
import {
  AppBase,
  AppOptions,
  Entity,
  GraphNode,
  LAYERID_WORLD,
  Mat4,
  NullGraphicsDevice,
  RenderComponentSystem,
  StandardMaterial,
} from 'playcanvas';
import { expect, it } from 'vitest';

import { createClosetMesh } from '@/entities/character/lib/playcanvas/closet-mesh';
import type { ClosetPart } from '@/entities/character/lib/playcanvas/closet-model';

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
  '$place에서 공용 표정이 모두 숨겨져도 피부와 옷은 공용 뼈와 장면의 조명 설정을 따라야 한다',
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
      const scene = new GraphNode('Scene');
      const bone = new GraphNode('Hips');
      scene.addChild(bone);
      const skin: ClosetPart = {
        node: new GraphNode('FigureBase'),
        material: {
          name: 'body',
          color: [1, 1, 1],
          metalness: 0,
          roughness: 1,
          doubleSided: false,
        },
        skin: { bones: [bone], inverseBind: [new Mat4()] },
        positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]),
        normals: new Float32Array(12),
        indices: new Uint16Array([0, 1, 2, 2, 1, 3]),
        joints: new Uint8Array(16),
        blendWeights: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
        targets: [
          { name: 'fit', positions: new Float32Array([0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
        ],
        weights: [0],
      };
      const hiddenEyes = { ...skin, node: new GraphNode('Eyes_E_Doe'), hidden: true };
      const base = { root: scene, parts: [hiddenEyes], animations: [] };
      const outfit = new GraphNode('Outfit');
      const hip = new GraphNode('Hips');
      outfit.addChild(hip);
      skin.skin = { bones: [hip], inverseBind: [new Mat4()] };
      const pants = { ...skin, node: new GraphNode('pants') };
      const model = { root: outfit, parts: [skin, pants], animations: [] };
      avatar.wear([base, model]);
      const renders = root.findComponents('render');
      expect(renders).toHaveLength(2);
      const [body, bottom] = renders.map(component => component.entity.render!.meshInstances[0]);
      expect(bottom.skinInstance).toBe(body.skinInstance);
      expect(bottom.castShadows).toBe(castShadows);
      expect(bottom.receiveShadows).toBe(true);
      expect(renders[1].entity.render!.layers).toEqual([layer]);
      expect((bottom.material as StandardMaterial).opacity).toBe(settings ? 0.75 : 1);
      const material = body.material;
      skin.material.color = [0.3, 0.1, 0.4];
      avatar.wear([base, model]);
      expect(body.material).toBe(material);
      expect((body.material as StandardMaterial).diffuse.clone().linear().r).toBeCloseTo(0.3);
      root.setPosition(3, 0, 5);
      bone.setLocalPosition(0, 0.4, 0);
      skin.weights[0] = 0.5;

      avatar.sync();
      expect(body.skinInstance!.bones[0].getPosition().y).toBeCloseTo(0.4);
      expect(body.skinInstance!.bones[0].getPosition().x).toBeCloseTo(3);
      expect(body.morphInstance!.morph.targets[0].deltaPositions[0]).toBeCloseTo(0.1);
      expect(body.morphInstance!.getWeight(0)).toBe(0.5);
      pants.hidden = true;
      skin.indices = skin.indices.subarray(0, 3);
      avatar.wear([base, model]);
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
