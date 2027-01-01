import { type AppBase, Asset, type ContainerResource, type Entity } from 'playcanvas';

/**
 * 모델 파일을 받아 장면에 놓을 수 있게 꺼냅니다.
 *
 * @param app 모델을 놓을 앱입니다.
 * @param path 파일 주소입니다.
 * @param signal 떠나면 기다리기를 멈추는 신호입니다.
 * @param contents 이미 압축을 푼 GLB가 있으면 같은 주소를 다시 받지 않습니다.
 * @returns 아직 장면에 넣지 않은 모델입니다.
 * @throws 모델을 받지 못하면 오류를 냅니다. 떠나서 멈춘 경우에는 `signal.reason`입니다.
 */
export const loadModel = (
  app: AppBase,
  path: string,
  signal: AbortSignal,
  contents?: ArrayBuffer | null,
) =>
  new Promise<Entity>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    // 앱을 지우면 엔진이 아래 콜백을 부르지 않아, 여기서 끝냅니다.
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    if (contents) app.assets.add(new Asset(path, 'container', { url: path, contents }));
    app.assets.loadFromUrl(path, 'container', (error, asset?: Asset) => {
      if (signal.aborted) return;
      if (error || !asset) reject(new Error(`모델을 받지 못했습니다: ${path} ${error ?? ''}`));
      else resolve((asset.resource as ContainerResource).instantiateRenderEntity());
    });
  });
