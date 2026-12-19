# KTX2/Basis 텍스처 압축

텍스처를 굽거나 로더를 고칠 때 읽는다. 이름 조회와 금지 함수는 [SKILL.md](../SKILL.md)에 있고, 여기서도 그대로 지킨다.

## 먼저: 압축이 아니라 제거가 우선이다

chaen은 GLB 안의 roughness/metallic 텍스처를 **런타임에 외부 ORM으로 덮어쓴다**
(`applyCharacterMaterials`, `applyScenePropMaterials`). 덮어써질 텍스처를 압축하는 건 낭비다.
**압축 전에 반드시 죽은 텍스처를 먼저 제거한다.**

어떤 텍스처가 덮어써지는지 판단하려면 `use-character-materials.ts`의 네 이름 집합을 본다.
(`SKIN_MESH_NAMES` / `HAIR_MESH_NAMES` / `OUTFIT_MESH_NAMES` / `GEAR_MESH_NAMES`)에
노드 이름이 걸리면 그 머티리얼의 `aoMap`/`roughnessMap`/`metalnessMap`은 전부 교체된다.
소품은 `frame_screen`을 뺀 **모든** 메시가 room ORM으로 교체된다.

> **함정:** 집합에 안 걸리는 노드가 있다. `eye_left`/`eye_right`(머티리얼 `눈`)는 네 집합
> 어디에도 없어서 GLB 안 `skin_roughness`를 계속 쓴다. 이걸 모르고 지우면 눈만 조용히 밋밋해진다.
> 지우기 전에 **노드 이름 → 집합 매칭을 전수 확인**할 것.

## 왜 PNG 최적화로는 부족한가

GPU VRAM은 **파일 크기가 아니라 해상도가 결정한다.** PNG는 디코딩 후 RGBA8로 업로드되므로
2048² 텍스처 하나가 밉맵 포함 약 21MB를 먹는다. PNG를 아무리 잘 줄여도 VRAM은 1바이트도 안 줄어든다.
KTX2는 GPU 압축 포맷을 그대로 올리므로 파일과 VRAM이 **함께** 준다.

또한 chaen 홈은 **canvas가 2개**(hero + contact)라 WebGL 컨텍스트가 둘이고,
같은 텍스처가 각 컨텍스트에 **따로 업로드**된다. VRAM 절감 효과가 두 배로 중요하다.

## 포맷 선택

| 텍스처 종류                  | 포맷      | 이유                                                                                                            |
| ---------------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| baseColor                    | ETC1S     | 압축률 우선. 색상은 아티팩트가 덜 보인다                                                                        |
| **ORM (roughness/metal/AO)** | **UASTC** | ETC1S는 RGB를 공동 인코딩해 채널이 서로 번진다. ORM은 R/G/B가 독립 신호라 이 번짐이 그대로 셰이딩 오류로 보인다 |
| **normal map**               | **UASTC** | ETC1S로 압축하면 노멀이 눈에 띄게 깨진다. 예외 없음                                                             |

> **ORM을 ETC1S로 굽지 마라.** 노트북 커버의 "Chaen" 각인은
> baseColor가 아니라 `gear_ORM`의 roughness 대비로 보이는데, ETC1S로 구우니 획이 끊기고
> 번져 보였다. 포맷(ETC1S/UASTC)·RDO·mipmap 생성을 각각 바꿔 가며 좁힌 결과 원인은
> **ETC1S의 채널 스미어 하나**였고, ORM만 UASTC로 바꾸자 원본과 구분되지 않았다.
>
> UASTC는 파일이 커지므로 **ORM 해상도를 baseColor보다 한 단계 낮추는 것**으로 상쇄한다.
> ORM은 색이 아니라 셰이딩 계수라 텍셀 밀도 요구가 낮다 (chaen은 2048² → 1024²).
>
> **VRAM 계산 시 주의:** 전송 포맷은 GPU가 정한다. three `KTX2Loader`는 BPTC를 지원하는
> 데스크톱에서 ETC1S도 UASTC도 **BC7(1바이트/텍셀)**로 푼다. 이 경우 ETC1S를 골라도
> VRAM 이득은 없고 파일만 작아진다. ETC1S의 VRAM 이득(ETC1 0.5바이트/텍셀)은
> ETC2만 지원하는 모바일에서 나온다.

## 인코더

`gltf-transform`의 `etc1s` / `uastc` **CLI 커맨드는 쓰지 않는다.** 시스템에 KTX-Software
바이너리를 요구해 재현이 어렵고(`basis_universal` npm 패키지는 리눅스 바이너리만 담고 있어
macOS에서 돌지 않는다), 플랫폼을 타지 않는 wasm 인코더인 **`ktx2-encoder`**를 devDependency로
쓴다. 프리셋은 `scripts/ktx2-presets.mjs` 한곳에 모아 GLB 안팎을 같은 규칙으로 굽는다.

압축은 텍스처 데이터만 건드리고 **노드나 머티리얼 이름은 손대지 않으므로** SKILL.md의 금지
목록과 충돌하지 않는다. 다만 `slots`(`normalTexture` 등)와 `pattern`으로 대상을 갈라
normal/ORM만 UASTC로 보내야 한다.

> **함정:** `ktx2` 트랜스폼은 인코딩 실패를 `logger.warn`으로만 남기고 그 텍스처를 원본
> 포맷 그대로 통과시킨다. 로그를 놓치면 절반만 변환된 에셋이 조용히 배포되므로,
> 변환 후 **모든 텍스처가 `image/ktx2`인지 확인하고 아니면 빌드를 세운다**
> (`assertAllTexturesAreKtx2`).

## 로더 배선 (여기가 실제로 어려운 부분)

**1. transcoder를 self-host한다.** CDN 의존을 만들지 않는다.

`pnpm sync:decoders`(`scripts/sync-decoders.mjs`)가 `three/examples/jsm/libs`에서
`public/decoders/{basis,draco}/`로 복사한다. 디코더는 three 버전과 짝이 맞아야 하므로
**three를 올린 뒤에는 이 스크립트를 다시 돌린다.**

**2. `KTX2Loader`는 실제 `WebGLRenderer`로 `detectSupport()`를 호출해야 한다.**
지원 포맷(ASTC/ETC/BC/PVRTC)을 렌더러에서 질의하기 때문이다. 렌더러 없이 만든 로더는
transcode 단계에서 실패한다.

**3. drei `useGLTF`에는 네 번째 인자 `extendLoader`로 물린다.**
chaen에서는 `entities/scene/model/use-scene-gltf.ts`가 씬 GLB를 여는 유일한 통로이고,
`useGLTF.setDecoderPath`도 여기 모여 있다.

```ts
const gl = useThree(state => state.gl);
useGLTF(path, true, true, loader => {
  loader.setKTX2Loader(resolveKtx2Loader(gl));
});
```

> **함정 (chaen 고유):** canvas가 2개다. 두 렌더러의 지원 포맷 집합이 다를 수 있어
> "전역 싱글턴 금지"가 직관이지만, **로더를 나눠도 공유는 사라지지 않는다.** R3F `useLoader`는
> 로드 결과를 URL 단위로 전역 캐시하므로 KTX2는 먼저 로드한 컨텍스트의 포맷으로 한 번만
> transcode되고, GLB도 한 번 파싱해 두 씬이 clone해 쓴다. 로더를 나누면 GLB를 두 번 받을 뿐이다.
>
> 그래서 chaen은 **인스턴스 하나 + `detectSupport` 최초 1회**로 가고, 두 번째 렌더러에서는
> *버릴 로더*로 감지해 포맷 집합이 같은지 **검증만** 한다(`shared/lib/three/ktx2-loader.ts`).
> 공유 로더에 `detectSupport`를 다시 부르면 안 된다. `KTX2Loader`는 worker를 만들 때 그 시점의
> `workerConfig`를 구워 넣으므로, 덮어쓰면 한 pool 안에 설정이 다른 worker가 섞인다.
>
> 인스턴스를 하나로 유지하는 방법: R3F `useLoader`는 생성자뿐 아니라 **로더 인스턴스**도 받는다.
> 생성자를 넘기면 클래스마다 인스턴스가 따로 생겨 worker pool과 transcoder wasm이 이중으로 뜬다.

**4. `public/textures/*`는 GLB 밖에 있다.** `useTexture`(drei)는 KTX2를 못 읽는다.
drei의 `useKTX2`도 쓰지 않는다. three-stdlib의 KTX2Loader를 쓰고 transcoder 기본 경로가
외부 CDN이라, 자체 호스팅한 transcoder와 구현이 갈린다. 대신 `shared/lib/three/use-ktx2-textures.ts`
(공유 로더를 `useLoader`에 그대로 넘긴다)로 교체하는 호출 지점:

- `entities/character/lib/use-character-materials.ts`: ORM 4종
- `entities/scene/lib/use-scene-prop-materials.ts`: room ORM

> **함정 (해소됨):** `prepareOrmTexture`의 `flipY = false`는 KTX2에서도 그대로 맞다.
> `CompressedTexture`는 **생성자가 이미 `flipY = false`**이기 때문이다. `colorSpace`도
> KTX2 DFD의 transfer function 판정과 같은 값이 나온다. ORM은 `NoColorSpace`,
> baseColor는 `SRGBColorSpace`. 둘 다 명시적 가드로 남겨 두면 된다.

**5. Draco 디코더도 같이 self-host한다.** drei `useGLTF`는 기본으로 DRACOLoader를 준비하며
외부 CDN 경로를 세팅하므로, `useGLTF.setDecoderPath('/decoders/draco/')`로 덮는다.
지오메트리는 Meshopt로 압축돼 있어 실제로 쓰이진 않지만 방어적으로 유지한다.

## 폴백

`detectSupport`가 아무 포맷도 못 찾으면 로드가 실패한다. PNG를 병행 유지하면 자산이 두 벌이
되므로 **권장하지 않는다.** 대신 로드 실패를 조용히 삼키지 말고 기존 `SceneBrowserFallback`
경로로 떨어뜨린다 (`use-scene-webgl-availability.ts`에 이미 가용성 판단 훅이 있다).

## 검증

```js
renderer.info.memory; // { geometries, textures }는 **개수**다. 바이트가 아니다
```

VRAM 바이트를 재려면 WebGL 컨텍스트의 `texStorage2D` / `compressedTexImage2D` 호출을 가로채
`internalformat`과 밉 레벨 수로 할당량을 합산한다. 캔버스가 2개면 컨텍스트별로 따로 집계하고,
렌더 타깃(그림자·postprocessing)은 밉맵이 없으므로 에셋 텍스처와 분리해서 본다.

- **화질 비교 지점** (전후 같은 카메라 위치 스크린샷):
  얼굴 클로즈업(피부 그라데이션·눈) / 머리카락 알파 경계 / 옷(가장 큰 텍스처) /
  헤드폰·노트북 금속 표면(ORM 정밀도가 낮으면 여기서 티가 난다) / 소품 나뭇결
- **Safari(iOS 포함)를 반드시 확인한다.** 지원 포맷이 달라 Safari에서만 깨지는 사례가 흔하다.
- 색이 달라 보이면 **압축 설정을 조정한다. 조명이나 톤매핑을 만지지 않는다.**
