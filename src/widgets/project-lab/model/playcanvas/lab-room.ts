import {
  type AppBase,
  Color,
  Entity,
  type Material,
  StandardMaterial,
  type Texture,
} from 'playcanvas';

import { createShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { addLabDome } from '@/widgets/project-lab/model/playcanvas/lab-dome';
import { addLabFloor } from '@/widgets/project-lab/model/playcanvas/lab-floor';
import { addLabGlobe } from '@/widgets/project-lab/model/playcanvas/lab-globe';
import { addLabWalls } from '@/widgets/project-lab/model/playcanvas/lab-interior';
import { addLabLibrary } from '@/widgets/project-lab/model/playcanvas/lab-library';
import { addFloorLight } from '@/widgets/project-lab/model/playcanvas/lab-light';
import { addLabOutlook } from '@/widgets/project-lab/model/playcanvas/lab-outlook';
import { mountPart } from '@/widgets/project-lab/model/playcanvas/lab-parts';
import {
  addLabMount,
  addLabPlatform,
  addLabTube,
  LAB_PIVOT,
} from '@/widgets/project-lab/model/playcanvas/lab-telescope';

/**
 * 방 껍질은 창으로 들어오는 햇빛을 가리지 않게 그림자를 끕니다.
 * 책장과 관측대를 나눠 시야 밖에 있는 부분은 그리지 않습니다.
 */
export const createLabRoom = (
  app: AppBase,
  material: Material,
  maps: Record<string, Texture>,
  night: boolean,
) => {
  const root = new Entity('observatory', app);
  const wall = createShapeBatch(),
    fixed = createShapeBatch(),
    platform = createShapeBatch(),
    library = createShapeBatch(),
    glow = createShapeBatch(),
    tube = createShapeBatch();
  addLabFloor(app, root, maps.floor, maps.weave);
  addLabOutlook(app, root, maps.backdrop);
  addFloorLight(app, root, night);
  addLabWalls(wall, fixed, glow);
  addLabDome(wall, glow);
  addLabPlatform(platform, glow);
  addLabMount(platform);
  addLabLibrary(library, fixed);
  addLabGlobe(app, root, library);
  addLabTube(tube);

  const light = new StandardMaterial();
  light.useLighting = false;
  light.diffuse = new Color(0, 0, 0);
  light.emissive = new Color(1, 1, 1);
  light.emissiveVertexColor = true;
  light.vertexColorGamma = true;
  light.update();
  root.once('destroy', () => light.destroy());

  const device = app.graphicsDevice;
  mountPart(app, root, 'rotunda', wall.build(device), material, false);
  mountPart(app, root, 'furnishings', fixed.build(device), material);
  mountPart(app, root, 'platform', platform.build(device), material);
  mountPart(app, root, 'library', library.build(device), material);
  mountPart(app, root, 'lamps-and-sky', glow.build(device), light, false);
  const scope = mountPart(app, root, 'telescope', tube.build(device), material);
  scope.setLocalPosition(...LAB_PIVOT);
  /** 별지도가 오른쪽으로 향하면 경통도 오른쪽으로 움직입니다. 입력은 방위각과 고도 변화량(도)입니다. */
  const aim = (yaw: number, pitch: number) => scope.setLocalEulerAngles(30 - pitch, 231 - yaw, 0);
  aim(0, 0);
  return { root, aim };
};
