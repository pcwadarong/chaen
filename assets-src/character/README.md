# 캐릭터 제작 기준

새 파츠는 [gallery-motion.blend](motion/gallery-motion.blend)를 복제해서 만든다. [미리보기](motion/preview.html)에서 A·B·C 얼굴과 공통 동작을 확인할 수 있다. `rig`, `wardrobe`, `face`, `hair`에 남긴 Blender 파일은 이전 제작 단계다.

## 파츠를 바꿀 때

- **몸과 동작** — `FigureBase`와 `FigureRig`의 58개 관절, 24fps, 1~433프레임의 마커 12개를 유지한다. 몸을 가리는 마스크는 원본에 남고 GLB 출력 시 적용된다.
- **얼굴** — `Face - common`의 코와 입을 공유한다. `Face - A_Round`, `Face - B_Lift`, `Face - C_Soft`에는 눈과 눈썹이 각각 있다. 새 눈은 눈 깜빡임까지 확인한다.
- **머리** — `Hair - Espresso bob`에서 앞·옆·뒤 머리와 핀을 따로 편집한다. 고개를 들거나 앉았을 때 뒷머리와 카라가 겹치는지 본다.
- **옷과 신발** — 소매와 옆구리, 앉을 때 손과 허벅지, 발목과 신발 입구를 확인한다. 옷이 덮는 범위가 달라지면 `CoveredByCardigan`, `CoveredByDenim`, `CoveredByFootwear`도 맞춘다.

## 새 조합 내보내기

저장소 루트에서 Blender 5.3, Python 3, Node.js와 설치된 프로젝트 의존성을 사용한다.

```sh
python3 assets-src/character/motion/build.py ./out/look-01 --source ./look-01.blend
```

`--source`를 생략하면 기준본을 쓴다. 결과 폴더는 새로 생성되며 `gallery-A.glb`, `gallery-B.glb`, `gallery-C.glb`, `preview.html`이 함께 나온다.

GLB는 조합별 완성본이다. 현재 [내보내기](motion/export.py)는 얼굴 세 종류를 선택하고 [경량화](motion/pack.mjs)는 같은 재질과 스킨을 쓰는 파츠를 합쳐 메시 7개를 만든다. 얼굴 슬롯을 늘리거나 메시 이름·재질 구성을 바꾸면 선택 규칙과 병합 조건, 미리보기의 얼굴 버튼도 확인한다.

이동 속도와 의자 위치는 [pack.mjs](motion/pack.mjs) 상단에 원본 배율로 기록했다. 걷기와 달리기는 제자리에서 재생되므로 장면에서 이동량을 적용한다.

## 마을 옷장 파일을 다시 만들 때

기본 몸과 얼굴, 헤어, 액세서리와 동작의 기준은 `public/models/closet/v1/base.glb`다. 이 파일을 먼저 준비한 뒤 저장소 루트에서 아래 순서로 실행한다.

1. Node.js 26과 unzip으로 `node scripts/character-closet/pack.mjs`를 실행한다. `wardrobe-set/gallery-wardrobe.zip`의 A1~D4를 변환하면서 기본 모델과 58개 관절과 12개 동작이 일치하는지 검사한다.
2. `wardrobe-set/S03.blend`를 수정했다면 `node scripts/character-closet/balloon.mjs`로 벌룬 팬츠를 내보낸다. Blender 실행 경로는 환경 변수 `BLENDER`로 지정할 수 있다.
3. Playwright Chromium을 설치한 뒤 `node scripts/character-closet/thumbnails.mjs --all`로 선택 이미지를 만든다. 배포된 파일을 교체하면 모델과 이미지의 캐시 경로도 갱신한다.
