import { MeshoptDecoder } from 'meshoptimizer/decoder';
import {
  AppBase,
  AppOptions,
  CameraComponentSystem,
  ContainerHandler,
  createGraphicsDevice,
  DEVICETYPE_WEBGL2,
  type GraphicsDevice,
  LightComponentSystem,
  meshoptInitialize,
  RenderComponentSystem,
  RenderHandler,
  RESOLUTION_AUTO,
} from 'playcanvas';

/** 이보다 촘촘하게 그리지 않습니다. */
const MAX_PIXEL_RATIO = 1.75;

/**
 * 필요한 것만 넣은 앱을 만듭니다. `Application`은 물리와 소리까지 모두 들어 있어 받는 코드가 커집니다.
 */
const createApp = (canvas: HTMLCanvasElement, device: GraphicsDevice) => {
  const options = new AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [RenderComponentSystem, CameraComponentSystem, LightComponentSystem];
  options.resourceHandlers = [ContainerHandler, RenderHandler];
  const app = new AppBase(canvas);
  app.init(options);
  // 엔진은 못 받은 모델을 다섯 번 더 받아 봅니다. 그동안 로딩 화면에 머물러, 바로 글 목록을 보여주게 끕니다.
  app.loader.disableRetry();
  app.setCanvasResolution(RESOLUTION_AUTO);
  // 움직이는 것이 있을 때만 그립니다.
  app.autoRender = false;

  return app;
};

/** 앱을 지우고 GPU를 돌려줍니다. 브라우저가 동시에 열어 두는 WebGL 수에 한도가 있어 바로 놓습니다. */
const destroyApp = (app: AppBase, canvas: HTMLCanvasElement) => {
  app.destroy();
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
};

/**
 * 전시실과 로비가 쓰는 앱을 만듭니다. 떠나면 스스로 지워집니다.
 *
 * @param canvas 그릴 캔버스입니다. 떠난 뒤에는 다시 쓸 수 없습니다.
 * @param signal 떠나면 앱을 지우는 신호입니다.
 * @returns 움직이는 것이 있을 때만 그리는 앱입니다.
 * @throws 그래픽 장치를 못 만들면 오류를 냅니다. 만드는 동안 떠났으면 `signal.reason`입니다.
 */
export const createRoomApp = async (canvas: HTMLCanvasElement, signal: AbortSignal) => {
  const device = await createGraphicsDevice(canvas, {
    alpha: false,
    antialias: true,
    // 셰이더를 GLSL로만 적어 WebGL2로 고정합니다.
    deviceTypes: [DEVICETYPE_WEBGL2],
    stencil: false,
  });
  if (signal.aborted) {
    device.destroy();
    throw signal.reason;
  }

  device.maxPixelRatio = Math.max(1, Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio));
  meshoptInitialize({ decoder: MeshoptDecoder });
  const app = createApp(canvas, device);
  signal.addEventListener('abort', () => destroyApp(app, canvas), { once: true });

  return app;
};
