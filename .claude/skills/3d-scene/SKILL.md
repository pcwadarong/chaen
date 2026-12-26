---
name: 3d-scene
description: chaen의 3D 장면(홈 히어로, contact, 갤러리 로비와 방)이 실행되는 코드를 만들거나 고칠 때 쓴다. "버벅여", "화질이 흐려", "폰이 뜨거워", "dpr", "LOD", "방 들어갈 때 멈춰", "장면 전환", "로딩이 길어", "빈 화면이 보여", "PlayCanvas로 옮기자", "방이 어두워", "조명 바꿔줘" 같은 요청에 쓴다. 화질과 DPR, 렌더 루프 멈추기, 로딩, 장면 전환, 자원 해제, PlayCanvas 이전 때 지킬 것을 담고 있다. Canvas나 useFrame이 있는 파일을 바꾸기 전에 읽는다. GLB·텍스처 파일은 3d-gltf-pipeline, 로비를 굽는 일은 3d-baked-room을 쓴다.
---

# 3D 장면 실행

막으려는 실패는 세 가지다. 큰 화면에서 픽셀이 폭증하는 것, 안 보이는 장면이 계속 도는 것, 장면이 바뀔 때 멈추거나 빈 화면이 보이는 것이다.

엔진에 상관없는 일반 기준(측정법, LOD 단계, 캐릭터 동작, three.js와 PlayCanvas의 함정)은 전역 `3d-build` 스킬(개인 설정 레포)에 있다. 이 문서는 chaen의 실제 파일과 값만 다룬다.

PlayCanvas로 옮기는 작업이면 [references/playcanvas-migration.md](references/playcanvas-migration.md)를 먼저 읽는다.

## 지금 있는 캔버스

| 캔버스                                              | DPR 상한                | 루프           | 그림자                    |
| --------------------------------------------------- | ----------------------- | -------------- | ------------------------- |
| 홈 히어로 `home-hero-stage-canvas.tsx`              | stacked 1.25, wide 2    | always / never | wide만                    |
| contact `contact-scene-canvas.tsx`                  | 좁으면 1.35, 넓으면 1.5 | always / never | 켬                        |
| 갤러리 로비 `gallery-lobby-canvas.tsx`              | 1.75                    | always / never | 켬                        |
| 갤러리 방(코드로 만든 방) `gallery-room-canvas.tsx` | 1.75                    | always / never | 켬                        |
| 갤러리 방(PlayCanvas) `lit-room-canvas.tsx`         | 1.75                    | demand / never | 천장빛과 볕, 한 번만 그림 |

홈에는 캔버스가 둘이고 같은 텍스처가 각각 GPU에 올라간다. 텍스처 하나를 더하면 두 배로 센다.

## 화질과 DPR

- 홈과 contact의 값은 `src/entities/scene/model/scene-render-quality.ts` 한 곳에 있다. 캔버스 파일에 숫자를 새로 적지 않는다. 갤러리 캔버스 셋에는 `[1, 1.75]`가 직접 적혀 있으니, 갤러리 화질을 바꾸는 작업이면 이 파일로 옮긴다
- **상한을 새로 정할 때는 배율이 아니라 픽셀 총량을 기준으로 한다.** 지금 값은 화면이 커져도 배율이 그대로라 큰 태블릿과 모니터에서 픽셀이 면적만큼 늘어난다. `Math.sqrt(최대 픽셀 / 화면 면적)`으로 줄이면 기기 종류로 나눌 때처럼 경계에서 화질이 뚝 떨어지지 않는다
- 폭으로만 나눈 분기는 큰 태블릿을 데스크톱처럼 다룬다. wide 분기를 고치면 태블릿 세로와 가로를 같이 본다
- 낮은 화질에서도 안티앨리어싱은 남긴다. 끄면 액자 테두리와 기타 줄 같은 얇은 선에 계단이 보인다
- 아웃라인은 `outline-effect.tsx`가 `EffectComposer`로 그린다. 컴포저로 그리면 `<Canvas>`의 `antialias`가 적용되지 않아 `multisampling`을 따로 준다. 이 값을 빼면 데스크톱에서만 계단이 생긴다
- 폰에서는 컴포저를 쓰지 않는다(`enableOutlineComposer: false`). 후처리를 더할 때도 이 구분을 지킨다

## 반복되는 물체와 거리

- 로비와 방에 같은 모양을 여러 개 놓으면 인스턴싱한다. 켜고 끄거나 움직이는 것은 정적으로 합치지 않는다
- 지금 카메라는 한 장소 안에서만 움직여 거리별 LOD가 없다. 걸어 다니는 마을처럼 먼 물체와 여러 캐릭터가 생기면 그때 거리와 **인원 상한**을 같이 정한다(전역 `3d-build`의 render-cost.md)
- 켜지고 꺼지는 조명은 개수를 바꾸지 말고 세기를 바꾼다. 개수가 바뀌면 조명을 받는 모든 재질이 다시 컴파일된다(`lobby-buildings.tsx`의 `pointLight`)

## 렌더 루프

- 새 캔버스는 `useCanvasVisibilityFrameloop`(`src/shared/lib/three/use-render-when-visible.ts`)의 값을 `frameloop` **prop으로** 넘긴다. 안에서 `setFrameloop`을 부르면 다음 리렌더에서 prop 값으로 돌아간다
- 계속 움직이는 장면은 always, 입력이 있을 때만 바뀌는 장면은 demand를 쓴다. 캐릭터 mixer나 gsap이 도는 장면을 demand로 바꿔도 매 프레임 다시 그려 이득이 없다
- demand 장면은 값을 바꾼 쪽이 `invalidate()`를 부르고, 화면에 돌아올 때 한 번 그린다(`start-playcanvas-room.ts`의 `invalidate`)
- `frameloop`이 바뀌면 clock이 0부터 다시 시작한다. 경과 시간은 ref에 `Math.min(delta, 0.1)`로 쌓는다(`lobby-buildings.tsx`). 상한이 없으면 돌아온 첫 프레임에 크게 튄다
- **이 훅은 화면 밖과 가려진 탭만 안다.** 전체 화면 대화상자나 메뉴가 캔버스를 덮어도 교차 상태는 보임이라 계속 그린다. 큰 덮는 화면을 더하면 실제로 덮인 동안만 멈추게 연결하고, 열리는 애니메이션이 끝나기 전에는 멈추지 않는다

## 로딩

- 홈 GLB는 홈 라우트 그룹의 레이아웃에서만 미리 받는다(`scene-asset-preloader.tsx`). 루트 레이아웃에 두면 3D가 없는 페이지도 받고, 페이지 안에 두면 데이터 조회가 끝나야 시작한다
- 여기서는 바이트만 받는다. KTX2를 풀려면 렌더러가 있어야 해서 파싱은 캔버스가 한다
- "캔버스가 생김", "첫 프레임", "내용이 그려진 첫 프레임"은 다르다. 홈의 로딩 시간은 `scene-timing.ts`의 `scene:first-content-frame`으로 잰다. 첫 프레임은 빈 장면이다. 이 표시는 홈 히어로의 `SceneTimingProbe`만 찍고, 한 번 찍히면 다시 안 찍는다. 로비와 방은 표시를 따로 만들고, 다시 들어올 때마다 새로 찍어야 잴 수 있다
- 로딩 화면은 첫 화면에 필요한 것만 기다린다. 갤러리 방은 방만 기다리고, 장식과 작품은 나중에 나타난다. 새 에셋을 같은 Suspense 경계에 넣으면 그것까지 기다린다
- 새 방은 모델과 텍스처를 나란히 받는다(`start-playcanvas-room.ts`의 `Promise.all`). 모델이 온 뒤에 텍스처를 부르면 두 번 기다린다
- WebGL이 없거나 로드에 실패하면 글로 된 화면이 나온다(`useSceneWebglAvailability`, `RoomErrorBoundary`, `SceneBrowserFallback`). 새 장면도 같은 길을 만든다. 실패하면 로딩 화면이 영원히 남지 않는지 확인한다

## 장면 전환

지금은 로비에서 문 앞까지 카메라가 다가간 뒤 `router.push`로 방 페이지에 간다. 캔버스가 바뀌는 전환이라 다음을 지킨다.

- 이전 화면에서 새 화면까지 배경이 끊기지 않게 한다. 로비는 하늘 그라데이션을, 방은 `SceneLoadingShell`을 먼저 깐다. 비우면 페이지 배경이 번쩍인다
- 도착 처리는 한 번만 한다(`gallery-lobby-canvas.tsx`의 `hasArrivedRef`). 매 프레임 거리로 판정해서 막지 않으면 여러 번 이동한다
- 움직임 줄이기 설정이면 카메라를 바로 옮긴다
- 떠날 때 자원을 해제한다(「자원」). 로비와 방을 열 번 오가며 `renderer.info.memory`의 텍스처와 지오메트리 수가 계속 늘지 않는지 본다

걸어서 자주 오가는 공간이 되면 한 캔버스에 여러 장소를 두는 쪽이 맞다. 그때는 장소마다 렌더 레이어를 따로 두고 레이어를 켜고 끈다. 빛, 소리, 포인터 이벤트도 안 보이는 장소에서 같이 끈다. 주소는 장소마다 유지해 링크로 바로 들어올 수 있게 한다.

## 화면을 꽉 채우는 장면

갤러리 로비와 방은 앱 틀 없이 화면 전체와 iOS Safari 막대 뒤까지 채운다. 새 장면도 같은 길을 쓴다.

- 장면의 바깥 요소에 `data-app-immersive`를 단다. 앱 틀이 풀리고, 메뉴가 장면 위에 투명하게 얹힌다. 글로 된 화면에는 달지 않는다
- `useSceneBleed()`를 부르고 페이지 높이를 `calc(100dvh + 2 * var(--scene-bleed, 0px))`로 둔다. 위아래에 얹는 글자와 버튼은 `--scene-bleed`만큼 안쪽에 놓는다
- 구도는 캔버스 높이에서 `2 * bleed`를 뺀 높이로 정하고, 카메라 시야각만 `widenFov`로 늘린다. 누른 자리를 직접 계산하면 거기에도 늘린 시야각을 쓴다
- 얹는 요소에 `fixed`나 `sticky`를 쓰지 않는다. Safari가 그 색으로 막대 뒤를 칠해 장면이 가려진다. 오류가 없어 Safari에서 봐야 안다

## 자원

- 씬 GLB는 `useSceneGltf` 하나로 연다. KTX2 로더와 디코더 경로가 여기 묶여 있다. `useGLTF`를 직접 부르면 텍스처가 안 풀리거나 외부 CDN을 부른다
- 캐시된 GLB의 `scene`은 원본이다. clone해서 쓰고, 고칠 재질도 clone한다. 원본은 dispose하지 않는다. 다시 들어왔을 때 쓴다
- 코드로 만든 지오메트리, 텍스처, 렌더 타깃은 만든 곳이 dispose한다(`use-canvas-texture.ts`). PlayCanvas 방은 앱을 지우면 함께 사라진다
- 늦게 도착한 텍스처는 이미 떠났으면 바로 버린다(`hang-artworks.ts`의 `signal.aborted`)
- GPU 컨텍스트를 잃었다가 되찾으면 three가 모델과 텍스처는 다시 올리지만, 실행 중에 찍은 반사는 비어 있다. 렌더 타깃을 만들면 `webglcontextrestored`에서 다시 찍는다
- PlayCanvas 재질의 조각은 `lit-surface.ts` 한 곳에서만 바꾼다. 엔진을 올리면 조각이 바뀌었는지 보고 `CHUNKS_VERSION`을 함께 올린다. 바탕색 조각(`diffusePS`)이 없거나 모양이 바뀌면 `createLitSurface`가 오류를 던져 방 대신 글 목록이 뜬다. 다른 조각이 바뀌면 오류 없이 효과만 빠질 수 있어 화면으로 확인한다

## 확인

- [ ] 홈 히어로, contact, 로비, 방 중 바뀐 곳을 폰 폭, 태블릿 세로·가로, 넓은 화면에서 봤다
- [ ] 화면 밖으로 스크롤하거나 탭을 바꿨다 돌아왔을 때 빈 화면이나 튀는 동작이 없다
- [ ] 다른 페이지로 갔다 돌아와도 캐릭터 애니메이션과 텍스처가 멀쩡하다
- [ ] 성능을 주장하면 같은 장면에서 전후를 번갈아 세 번 재고, 기기와 화면 크기를 적었다
- [ ] 실제 폰과 Safari는 안 봤으면 "미실행"이라고 적었다
- [ ] 새 상수가 `scene-render-quality.ts`처럼 테스트가 있는 순수 함수에 있다
