# PlayCanvas로 옮길 때

three.js(R3F)에서 PlayCanvas로 옮기기 전에 읽는다. 갤러리의 로비와 세 방(상업, Illustration, 사진)은 PlayCanvas 2.25.0과 실시간 조명으로 옮겼다. 옛 홈 히어로와 contact는 아직 three.js이고, 그 부분의 엔진 사실은 2.24.4 소스에서만 확인했다. 버전을 올리면 `node_modules/playcanvas/build/playcanvas.d.ts`에서 다시 확인한다.

엔진 일반 함정과 API 짝은 전역 `3d-build` 스킬의 `references/playcanvas.md`에 있다. 여기는 chaen에서 걸리는 것만 적는다.

## 정한 것과 남은 것

- **방에는 빛을 굽지 않는다.** 때마다 그림을 새로 구워 받는 대신 엔진이 실시간으로 계산한다
- 엔진은 `@playcanvas/react` 없이 직접 쓴다. 앱을 만들고 지우는 코드는 로비와 방이 같이 쓰는 `create-room-app.ts`에 있다
- 방 하나에 앱(캔버스) 하나다. 마을처럼 한 앱에 여러 장소를 둘지는 정하지 않았다
- 홈 히어로와 contact까지 옮길지는 정하지 않았다. 사용자와 정하기 전에 옮기지 않는다

## 세 방의 구조

| 파일(`src/widgets/gallery-room/`)         | 하는 일                                               |
| ----------------------------------------- | ----------------------------------------------------- |
| `model/rooms/*-room-spec.ts`의 `lighting` | 조명의 자리, 세기, 튄 빛. 조명은 여기서만 고친다      |
| `model/room-lights.ts`                    | 때마다의 분위기, 그림 조명과 벽등을 만드는 순수 함수  |
| `model/playcanvas/add-room-lights.ts`     | 엔진에 조명을 달고 그림자를 한 번 그린다              |
| `model/playcanvas/lit-surface.ts`         | 빛을 받는 재질. `StandardMaterial`의 조각만 바꾼다    |
| `model/playcanvas/flat-shader.ts`         | 전구, 화면, 빛 상자처럼 빛을 받지 않는 재질           |
| `scripts/optimize-rooms.mjs`              | `assets-src/rooms`의 모델을 삼각형 예산에 맞춰 줄인다 |

견본 작품을 건 화면은 `spike/react-router`에서 `pnpm e2e:serve`로 띄우고 `/ko/test/gallery-room?hall=commission&time=evening`으로 연다. `hall`은 `commission`, `illustration`, `photo`, `time`은 `dawn`, `morning`, `sunset`, `evening`이다. 배포 빌드에는 없다.

## 전시실의 소품과 그림

램프, 벽등, 큰 화분, 원통 의자, 네모 방석은 `gallery_props.v1.glb` 하나에 있고 세 전시실이 돌려 쓴다. 방의 모델에 같은 소품을 다시 넣지 않는다.

- 자리는 방 정보의 `props`, 방마다 다른 색은 `tints`에 적는다. `tints`, `lamps`, `glows`의 열쇠는 메시 이름의 앞부분이다. 틀리면 에러 없이 색이 빠지거나 등이 켜지지 않아 `room-specs.test.ts`가 확인한다
- 여러 방이 쓰는 그림은 `gallery_<무늬>`로 하나만 둔다(나무, 코듀로이, 짜임, 타일). 새 천이 필요하면 짜임의 `repeat`부터 바꿔 본다
- 바닥이나 다른 물건에 완전히 닿는 밑면은 모델에 없어도 된다. 카메라가 바닥 위에만 있어 보이지 않는다. 책상처럼 떠 있는 것은 밑면을 남긴다
- 전시실 그림은 KTX2로 바꾸지 않는다. 2026-12-28에 잰 ETC1S는 WebP의 0.8~2.1배였고 푸는 코드 245KB를 더 받는다. 텍스처 메모리가 문제면 그림 크기부터 줄인다

## 전시실에서 걷기

전시실은 마을과 같은 임시 캐릭터로 걸어 다닌다. 카메라는 앞벽이 없는 쪽에서 따라간다. 등 뒤에서 돌리면 뚫린 쪽이 보인다.

| 파일                                     | 하는 일                                                     |
| ---------------------------------------- | ----------------------------------------------------------- |
| `src/entities/walker/`                   | 마을과 전시실이 같이 쓰는 걷기, 조작, 조이스틱, 캐릭터 모양 |
| `gallery-room/model/room-walk.ts`        | 가구에서 밀려나기, 빠르기와 크기, 앞에 있는 그림 찾기       |
| 방 정보의 `walk`                         | 가구의 바닥 자리(`solids`), 들어와 서는 자리, 칸막이 너머   |
| `room-layout.ts`의 `resolveFollowTarget` | 카메라가 따라갈 점. 화면이 좁을수록 끝까지 따라간다         |

- 가구를 옮기거나 더하면 `solids`도 고친다. 모델에서 읽지 않으므로 빠뜨리면 에러 없이 통과한다. 그림 앞이 막히면 `room-walk.test.ts`가 잡는다
- 캐릭터는 그림자를 드리우지 않는다. 방의 그림자는 한 번만 그려서, 켜면 처음 선 자리에 남는다. 발밑 그늘은 바닥 재질의 `FEET`가 그린다
- 작품 앞에서는 캐릭터가 `PRESENCE`로 사라진다. 남겨 두면 그림을 가린다
- 멈추고 0.7초가 지나면 그리지 않는다

## 로비의 구조

로비는 방과 같은 재질, 조명, 반사 코드를 쓴다. 다른 것은 아래 파일에 있다.

| 파일(`src/widgets/gallery-room/`)  | 하는 일                                                        |
| ---------------------------------- | -------------------------------------------------------------- |
| `model/rooms/lobby-spec.ts`        | 조명, 때마다의 분위기, 칠의 색, 문과 매표소를 고르는 자리      |
| `model/lobby.ts`                   | 고를 수 있는 것의 순서, 고개를 돌리는 한계, 화면 비율별 화각   |
| `model/playcanvas/create-lobby.ts` | 메시 이름으로 재질을 정하고 문의 상태(열림, 줄, 닫힘)를 그린다 |
| `ui/lobby/gallery-lobby.tsx`       | 키보드, 안내 글, 입장 코드 창, 3D가 안 될 때의 링크            |

- 메시 이름이 재질을 정한다. `props__<칠>`은 `finishes`에 같은 이름이 있어야 하고, 문마다 `glow_door_<관>`, `rope_<관>`, `focus_<관>`이 있어야 한다. `lobby-spec.test.ts`가 확인한다
- 연습 화면은 `/ko/test/gallery-lobby?time=evening`이다. 기본은 열린 문, 잠긴 문, 닫힌 문이 하나씩이고 `doors=open`이면 모두 열린다

### 조명의 비용

M 시리즈 맥, 1280x720 화면(DPR 상한 1.75), 아침, 같은 화면을 이어서 그려 잰 한 프레임이다(2026-12-26, 40프레임씩 세 번의 중앙값).

| 무엇                         | 상업방 | 사진방 |
| ---------------------------- | ------ | ------ |
| 처음(그림자 셋, 창살은 그림) | 11.3ms | 9.8ms  |
| 지금(그림자 둘, 창살은 틀)   | 7.3ms  | 5.9ms  |
| 조명을 모두 껐을 때          | 2.6ms  | 2.2ms  |

- 그림자를 드리우는 조명은 천장빛과 볕, 많아야 둘이다. 하나 늘 때마다 픽셀마다 비용이 든다
- `cookie`는 하나만 켜도 2ms쯤 들었다. 창살 무늬는 카메라가 보지 않는 레이어에 창틀을 세워 그림자로 만든다
- 방이 움직이지 않으므로 그림자는 처음과 장식이 놓일 때만 그린다(`SHADOWUPDATE_THISFRAME`)
- iOS Safari, Android 실기기, 탭 전환은 **미실행**이다. 폰의 GPU 시간은 재지 않았다

만들며 확인한 함정이다.

- 조명의 `intensity`가 1보다 작으면 엔진이 2.2제곱으로 어둡게 바꾼다. 원하는 세기의 `1/2.2`제곱을 넣는다
- 스포트라이트는 엔티티의 아래(-Y)를 비춘다. `lookAt` 뒤에 `rotateLocal(90, 0, 0)`을 한다
- 조명의 `layers`에 방의 레이어를 모두 넣는다. 빠진 레이어만 어둡다
- 그림자가 없는 등은 벽을 뚫는다. `range`를 옆 공간에 닿지 않게 줄인다
- 고르게 받는 빛만 올리면 물건 밑 그늘이 사라져 떠 보인다. 튄 빛을 그림자 지는 천장빛에도 싣는다
- `litUser*` 조각은 그림자 패스에도 들어간다. 방의 효과는 `#ifdef FORWARD_PASS` 안에 둔다
- 앱이 그림을 입히는 모델은 GLB만 보면 UV가 안 쓰이는 것처럼 보인다. `prune()`에 `keepAttributes: true`를 준다. 빠뜨리면 에러 없이 그림만 사라진다
- `ShaderMaterial`은 `transformInstancingVS`를 비워 둔다. `setInstancing`을 쓰면 `#ifdef INSTANCING`에 `getModelMatrix()`를 직접 적는다. 안 적으면 그 재질만 컴파일되지 않는다
- 엔진은 못 받은 모델을 5번 더 받아 본다. 그동안 글 목록이 안 나와 `app.loader.disableRetry()`를 부른다(7.1초에서 1.6초로 줄었다)
- `app.destroy()`는 GPU 연결을 끊지 않는다. `WEBGL_lose_context`로 직접 끊고, 끊은 캔버스는 다시 쓰지 않는다
- 큐브맵의 여섯 카메라는 비치는 재질을 뺀 레이어만 그린다. 찍고 있는 텍스처를 읽으면 안 된다

## 그대로 쓰는 것과 다시 만드는 것

| 무엇                           | 지금                                                        | 옮길 때                                                                                                                                 |
| ------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| GLB                            | `public/models/*.glb`                                       | 파일은 그대로 시험한다. 아래 「GLB 열기」                                                                                               |
| 무늬, 색 그림                  | `public/textures/*.webp`, `*.ktx2`                          | 그대로 쓴다                                                                                                                             |
| 방 정보, 카메라 값, 자리 계산  | `model/rooms/*-room-spec.ts`, `room-layout.ts`, `spring.ts` | three 타입이 없는 순수 함수라 그대로 쓴다                                                                                               |
| 화질 값                        | `scene-render-quality.ts`                                   | 범위의 상한만 쓴다. `maxPixelRatio`는 숫자 하나라 `Math.min(상한, devicePixelRatio)`를 넘긴다. 배열을 넘기면 캔버스 크기가 `NaN`이 된다 |
| 아웃라인                       | `outline-effect.tsx`(`postprocessing`)                      | 다시 만든다                                                                                                                             |
| 캐릭터 상태와 표정             | `features/character-animation`                              | 상태 규칙은 남기고 `AnimationMixer`에 닿는 부분만 바꾼다                                                                                |
| 카메라 조작, `Html`, `Preload` | drei                                                        | 대신할 것이 없다. 직접 만들거나 HTML을 화면 좌표에 맞춰 띄운다                                                                          |

새로 쓰는 코드에서 계산은 three 타입 없이 숫자 배열로 받는 순수 함수에 둔다. 그만큼 옮길 것이 준다.

## GLB 열기

chaen의 GLB는 전부 `EXT_meshopt_compression`과 `KHR_mesh_quantization`을 **필수**로 요구하고, 홈 모델은 `KHR_texture_basisu`도 요구한다.

- 첫 모델을 부르기 전에 `pc.meshoptInitialize({ decoder })`를 부른다. 안 부르면 하나도 안 열린다. 디코더는 `meshoptimizer/decoder`에서 가져온다
- KTX2는 `pc.basisInitialize(...)`로 준비한다. 지금 `public/decoders/basis/`는 three에서 복사한 것이라, 그대로 되는지 시험하고 엔진이 요구하는 버전과 맞춘다
- 캐릭터는 모프 타깃, 클립 4개, `KHR_texture_transform`, `KHR_materials_sheen`을 같이 쓴다. 눈 깜빡임, 하트, 노트북 화면, 옷 색까지 하나씩 눈으로 본다
- 메시를 이름으로 찾는 규칙은 엔진이 바뀌어도 같다. 이름 목록은 `3d-gltf-pipeline`에 있다

## 값이 같아도 다르게 보이는 것

| 무엇              | three.js                                | PlayCanvas                                                  |
| ----------------- | --------------------------------------- | ----------------------------------------------------------- |
| DPR               | `<Canvas dpr>`                          | `maxPixelRatio` 기본이 최대 1이다. 안 정하면 흐리다         |
| 각도              | 라디안                                  | 도                                                          |
| 텍스처 `flipY`    | 기본 true                               | 기본 false                                                  |
| 조명 세기, 톤매핑 | 홈은 ACES, 갤러리는 `flat`(톤매핑 없음) | 같은 숫자로 맞지 않는다. 같은 카메라에서 나란히 찍어 맞춘다 |

## 렌더 루프와 React

- `app.autoRender = false`는 그리기만 멈춘다. R3F의 `never`와 달리 `update`는 계속 돈다. 화면 밖에서는 캐릭터 갱신과 소리도 따로 멈춘다
- 갤러리 방의 demand는 `autoRender = false`와 `renderNextFrame = true`로 만든다. `invalidate()`를 부르던 자리에서 요청하되, **캔버스와 탭이 보일 때만** 요청한다. `renderNextFrame`은 화면 밖에서도 한 프레임을 그린다. 안 보이는 동안의 변경은 돌아올 때 한 프레임으로 그린다
- 앱은 effect에서 만들고 정리 함수에서 `app.destroy()`한다. 개발 모드의 Strict Mode는 effect를 두 번 돌려, 정리가 빠지면 앱이 둘 생긴다
- 엔진은 `next/dynamic`의 `ssr: false`로 부른다. 지금 캔버스들과 같은 방식이다
- 옮기는 동안 두 엔진이 같이 설치된다. 한 페이지가 둘을 다 받지 않는지 번들에서 확인한다

## 장소 전환과 군중을 새로 만들 때

- 장소마다 `Layer`와 배치 그룹을 따로 두고 `Layer.enabled`로 바꾼다. 루트 엔티티의 `enabled`를 바꾸면 배치 그룹을 다시 합쳐 드나들 때마다 멈춘다
- 카메라와 해의 `layers`를 같이 바꾼다. 나중에 온 모델은 World 레이어에 남으니 그 장소 레이어를 지정한다
- 새 장소의 재질은 처음 보이기 전에 작게 한두 프레임 그려 둔다
- 주민 캐릭터가 여럿이면 거리와 인원 상한으로 뼈 갱신, 그림자, 저폴리 대역을 나눈다

## 한 장면을 옮겼다고 말하려면

- [ ] 같은 카메라, 화면 크기, 시간대에서 전후를 나란히 찍었다
- [ ] 파일 크기, 첫 내용이 그려진 시간, 드로우콜, 프레임 시간을 전후로 쟀다
- [ ] 화면 밖, 탭 전환, 컨텍스트 손실 뒤 복구, 다른 페이지 왕복을 확인했다
- [ ] WebGL이 없을 때의 글 화면, 키보드 조작, 움직임 줄이기가 전과 같다
- [ ] iOS Safari와 Android 실기기에서 봤다. 안 봤으면 "미실행"이라고 적었다
- [ ] 남은 three.js 코드와 의존성을 지웠거나, 아직 쓰는 곳을 적었다
