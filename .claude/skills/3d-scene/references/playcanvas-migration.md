# PlayCanvas로 옮길 때

three.js(R3F)에서 PlayCanvas로 옮기기 전에 읽는다. 엔진 사실은 PlayCanvas 2.24.4 소스에서 확인했고, 아직 이 레포에 설치하거나 실행해 본 것은 아니다. 설치한 버전의 `node_modules/playcanvas/build/playcanvas.d.ts`에서 다시 확인한다.

엔진 일반 함정과 API 짝은 전역 `3d-build` 스킬의 `references/playcanvas.md`에 있다. 여기는 chaen에서 걸리는 것만 적는다.

## 먼저 정할 것

사용자와 정하기 전에 전체를 옮기지 않는다.

1. **범위**: 갤러리와 마을만 옮기는지, 홈 히어로와 contact까지 옮기는지
2. **캔버스 수**: 장소마다 하나인지, 한 앱에 여러 장소를 두는지. PlayCanvas 앱은 그래픽 장치를 하나씩 가져 앱끼리 텍스처를 나눠 쓰지 못한다
3. **React와 잇는 방법**: 엔진을 직접 쓰는지, `@playcanvas/react`를 쓰는지. 직접 쓰면 앱을 만들고 지우는 코드를 우리가 갖는다

추천하는 첫 시험은 **구운 방 하나**다. 캐릭터와 후처리가 없고, 같은 카메라에서 지금 화면과 나란히 비교할 수 있다. 대신 셰이더 수정이 가장 많아 어려운 부분을 먼저 확인한다.

## 그대로 쓰는 것과 다시 만드는 것

| 무엇                           | 지금                                                        | 옮길 때                                                                                                                                 |
| ------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| GLB                            | `public/models/*.glb`                                       | 파일은 그대로 시험한다. 아래 「GLB 열기」                                                                                               |
| 빛 그림, 무늬                  | `public/textures/*.webp`, `*.ktx2`                          | 그대로. 빛 그림은 두 번째 UV를 쓴다                                                                                                     |
| 방 정보, 카메라 값, 자리 계산  | `model/rooms/*-room-spec.ts`, `room-layout.ts`, `spring.ts` | three 타입이 없는 순수 함수라 그대로 쓴다                                                                                               |
| 화질 값                        | `scene-render-quality.ts`                                   | 범위의 상한만 쓴다. `maxPixelRatio`는 숫자 하나라 `Math.min(상한, devicePixelRatio)`를 넘긴다. 배열을 넘기면 캔버스 크기가 `NaN`이 된다 |
| 구운 방 재질                   | `create-baked-room.ts`의 `onBeforeCompile`                  | 다시 만든다. 셰이더 조각 이름이 다르다                                                                                                  |
| 아웃라인                       | `outline-effect.tsx`(`postprocessing`)                      | 다시 만든다                                                                                                                             |
| 캐릭터 상태와 표정             | `features/character-animation`                              | 상태 규칙은 남기고 `AnimationMixer`에 닿는 부분만 바꾼다                                                                                |
| 카메라 조작, `Html`, `Preload` | drei                                                        | 대신할 것이 없다. 직접 만들거나 HTML을 화면 좌표에 맞춰 띄운다                                                                          |

새로 쓰는 코드에서 계산은 three 타입 없이 숫자 배열로 받는 순수 함수에 둔다. 그만큼 옮길 것이 준다.

## GLB 열기

chaen의 GLB는 전부 `EXT_meshopt_compression`과 `KHR_mesh_quantization`을 **필수**로 요구하고, 홈 모델은 `KHR_texture_basisu`도 요구한다.

- 첫 모델을 부르기 전에 `pc.meshoptInitialize({ decoder })`를 부른다. 안 부르면 하나도 안 열린다. `meshoptimizer`는 지금 devDependency라 실행에 쓰려면 dependencies로 옮긴다
- KTX2는 `pc.basisInitialize(...)`로 준비한다. 지금 `public/decoders/basis/`는 three에서 복사한 것이라, 그대로 되는지 시험하고 엔진이 요구하는 버전과 맞춘다
- 캐릭터는 모프 타깃, 클립 4개, `KHR_texture_transform`, `KHR_materials_sheen`을 같이 쓴다. 눈 깜빡임, 하트, 노트북 화면, 옷 색까지 하나씩 눈으로 본다
- 메시를 이름으로 찾는 규칙은 엔진이 바뀌어도 같다. 이름 목록은 `3d-gltf-pipeline`에 있다

## 값이 같아도 다르게 보이는 것

| 무엇              | three.js                                                       | PlayCanvas                                                  |
| ----------------- | -------------------------------------------------------------- | ----------------------------------------------------------- |
| DPR               | `<Canvas dpr>`                                                 | `maxPixelRatio` 기본이 최대 1이다. 안 정하면 흐리다         |
| 각도              | 라디안                                                         | 도                                                          |
| 텍스처 `flipY`    | 기본 true                                                      | 기본 false                                                  |
| 빛 그림 세기      | `MeshBasicMaterial`이 π로 나눠 `Math.PI * lightRange`를 곱한다 | 이 보정을 그대로 옮기지 않는다. 같은 자리 밝기로 맞춘다     |
| 조명 세기, 톤매핑 | 홈은 ACES, 갤러리는 `flat`(톤매핑 없음)                        | 같은 숫자로 맞지 않는다. 같은 카메라에서 나란히 찍어 맞춘다 |

## 렌더 루프와 React

- `app.autoRender = false`는 그리기만 멈춘다. R3F의 `never`와 달리 `update`는 계속 돈다. 화면 밖에서는 캐릭터 갱신과 소리도 따로 멈춘다
- 구운 방의 demand는 `autoRender = false`와 `renderNextFrame = true`로 만든다. `invalidate()`를 부르던 자리에서 요청하되, **캔버스와 탭이 보일 때만** 요청한다. `renderNextFrame`은 화면 밖에서도 한 프레임을 그린다. 안 보이는 동안의 변경은 돌아올 때 한 프레임으로 그린다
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
