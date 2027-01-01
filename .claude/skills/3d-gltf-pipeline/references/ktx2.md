# KTX2/Basis 텍스처 압축

텍스처를 굽거나 로더를 고칠 때 읽는다. 이름 조회와 금지 함수는 [SKILL.md](../SKILL.md)에 있고, 여기서도 그대로 지킨다.

## 먼저: 압축이 아니라 제거가 우선이다

`scripts/optimize-models.mjs`는 옛 캐릭터와 소품 GLB에서, 실행 중에 바깥 ORM 그림으로 덮어쓰던 텍스처를 먼저 지운다.
그 파일을 불러오던 코드는 없어졌다. 새 모델에서도 쓰지 않는 텍스처는 **압축하기 전에 지운다.**

## 왜 PNG 최적화로는 부족한가

GPU VRAM은 **파일 크기가 아니라 해상도가 결정한다.** PNG는 디코딩 후 RGBA8로 업로드되므로
2048² 텍스처 하나가 밉맵 포함 약 21MB를 먹는다. PNG를 아무리 잘 줄여도 VRAM은 1바이트도 안 줄어든다.
KTX2는 GPU 압축 포맷을 그대로 올리므로 파일과 VRAM이 **함께** 준다.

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

**2. 기기가 읽는 포맷은 그래픽 장치에서 확인한다.** `load-room-ktx2.ts`의 `roomFormat`이 지원 포맷을 고르고,
맞는 포맷이 없으면 KTX2를 받지 않는다.

## 폴백

지원 포맷이 없거나 변환에 실패하면 같은 그림의 WebP를 받는다(`interior-maps.ts`의 `ROOM_WEBP`).

## 검증

VRAM 바이트를 재려면 WebGL 컨텍스트의 `texStorage2D` / `compressedTexImage2D` 호출을 가로채
`internalformat`과 밉 레벨 수로 할당량을 합산한다. 렌더 타깃(그림자)은 밉맵이 없으므로 에셋 텍스처와 분리해서 본다.

- **화질 비교 지점** (전후 같은 카메라 위치 스크린샷):
  얼굴 클로즈업(피부 그라데이션·눈) / 머리카락 알파 경계 / 옷(가장 큰 텍스처) /
  헤드폰·노트북 금속 표면(ORM 정밀도가 낮으면 여기서 티가 난다) / 소품 나뭇결
- **Safari(iOS 포함)를 반드시 확인한다.** 지원 포맷이 달라 Safari에서만 깨지는 사례가 흔하다.
- 색이 달라 보이면 **압축 설정을 조정한다. 조명이나 톤매핑을 만지지 않는다.**
