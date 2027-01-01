# 캐릭터 제작 기준

새 파츠는 [gallery-motion.blend](motion/gallery-motion.blend)를 복제해서 만든다. [미리보기](motion/preview.html)에서 A·B·C 얼굴과 공통 동작을 확인할 수 있다.

## 파츠를 바꿀 때

- **몸과 동작** — `FigureBase`와 `FigureRig`의 58개 관절, 24fps, 1~433프레임의 마커 12개를 유지한다. 몸을 가리는 마스크는 원본에 남고 GLB 출력 시 적용된다.
- **얼굴** — `Face - common`의 코와 입을 공유한다. `Face - A_Round`, `Face - B_Lift`, `Face - C_Soft`에는 눈과 눈썹이 각각 있다. 새 눈은 눈 깜빡임까지 확인한다.
- **머리** — `Hair - Espresso bob`에서 앞·옆·뒤 머리와 핀을 따로 편집한다. 고개를 들거나 앉았을 때 뒷머리와 카라가 겹치는지 본다.
- **옷과 신발** — 소매와 옆구리, 앉을 때 손과 허벅지, 발목과 신발 입구를 확인한다. 옷이 덮는 범위가 달라지면 `CoveredByCardigan`, `CoveredByDenim`, `CoveredByFootwear`도 맞춘다.

## 옷장의 새 헤어를 편집할 때

두 파일 모두 기준 동작과 함께 열린다. 아웃라이너에서 `Hair - H…` 컬렉션을 한 번에 하나씩 켠다.

| 편집 원본                          | 번호순 스타일                                                   | 처음 보이는 헤어 |
| ---------------------------------- | --------------------------------------------------------------- | ---------------- |
| [H11~H15](hair/hair-H11-H15.blend) | 높은 포니테일, 높은 양갈래, 한 갈래 땋기, 웨이브 반묶음, 리프컷 | H11              |
| [H16~H19](hair/hair-H16-H19.blend) | 긴 생머리, 풍성한 곱슬머리, 올백 포니테일, 히메컷               | H19              |

- 머릿결은 [공용 텍스처](hair/espresso-flow.png)의 세로 결을 쓴다. `Flow` UV의 V축을 머리 다발 길이에 맞추고, 결이 크게 꺾이는 골에서 나눈다. 같은 결을 반복하므로 UV 조각은 서로 겹치거나 0~1 범위를 넘어도 된다. 자동으로 다시 패킹하면 조각이 돌아가 결이 끊길 수 있다.
- 묶은 머리는 묶는 지점으로 결을 모은다. H12는 뒤 가르마 양쪽을 나누고 H19의 앞머리 끝은 일자로 내린다. UV 경계에서 정점을 분리할 때 양쪽의 법선과 관절 가중치, 모든 셰이프 키를 유지한다.
- 기본형은 `Basis`다. 모자에 맞출 때는 해당 모자의 `T… tuck` 셰이프 키 하나만 1로 올린다. 긴 머리 끝은 `Head`와 `Chest`의 가중치로 따라간다.
- 핀과 리본은 장식 쪽의 `H… fit`으로 위치를 보정한다. Blender 텍스트 `pin-fits.json`에 P00, P01, P02, T04 순서로 변환 행렬과 이동량을 기록했다. 이동량은 Blender 월드 좌표 기준 mm 단위다.
- 아래의 조합 내보내기는 얼굴 미리보기용이다. 옷장용 헤어 수정은 `wardrobe-set/base.glb`에 반영하고 배포용 파츠와 썸네일을 다시 만든다.

## 새 조합 내보내기

저장소 루트에서 Blender 5.3, Python 3, Node.js와 설치된 프로젝트 의존성을 사용한다.

```sh
python3 assets-src/character/motion/build.py ./out/look-01 --source ./look-01.blend
```

`--source`를 생략하면 기준본을 쓴다. 결과 폴더는 새로 생성되며 `gallery-A.glb`, `gallery-B.glb`, `gallery-C.glb`, `preview.html`이 함께 나온다.

GLB는 조합별 완성본이다. 현재 [내보내기](motion/export.py)는 얼굴 세 종류를 선택하고 [경량화](motion/pack.mjs)는 같은 재질과 스킨을 쓰는 파츠를 합쳐 메시 7개를 만든다. 얼굴 슬롯을 늘리거나 메시 이름·재질 구성을 바꾸면 선택 규칙과 병합 조건, 미리보기의 얼굴 버튼도 확인한다.

이동 속도와 의자 위치는 [pack.mjs](motion/pack.mjs) 상단에 원본 배율로 기록했다. 걷기와 달리기는 제자리에서 재생되므로 장면에서 이동량을 적용한다.

### 무릎을 굽혔을 때

정강이 본(`Shin`)이 발목을 움직이고 보조 본(`Knee`)이 무릎 앞의 둥근 윤곽을 받친다. 오금은 깊게 굽혔을 때 허벅지 뒤와 종아리가 조금 겹쳐도 된다. 겹침을 전부 펴면 다리가 활처럼 휘고 접히는 지점이 흐려진다.

[옆모습 비교](motion/knee-comparison.png)는 왼쪽부터 걷기, 달리기, 벤치에 앉기다. 위는 보정 전, 아래는 보정 후다. [착장별 확인](motion/knee-outfits.png)에서는 같은 자세에서 맨다리, 반바지, 롤업 청바지를 비교한다. 무릎 앞이 납작해지거나 피부가 옷을 뚫고 나오는지 확인한다.

## 마을 옷장 파일을 다시 만들 때

몸과 얼굴, 헤어, 액세서리와 동작을 모두 담은 원본은 [wardrobe-set/base.glb](wardrobe-set/base.glb)다. 얼굴과 헤어, 액세서리 선택 이미지도 이 원본에서 만든다. `public/models/closet/v5/base.glb`에는 몸, 얼굴, 기본 옷과 동작만 들어간다. 헤어(H01~H19), 안경(G01~G05), 핀(P00~P02), 모자와 리본(T01~T06)은 선택한 것만 내려받도록 각각 독립된 파일로 나눈다. 헤어 모델과 선택 이미지는 `public/models/closet/v4/`와 그 안의 `thumbs/`를 쓴다.

UV를 수정한 모델을 다시 내보낼 때는 아래 사진의 아랫줄과 비교한다. 윗줄은 수정 전 모습이다.

- [A2·B4·D2 인사 동작](wardrobe-set/sleeve-comparison.png)에서 니트의 어깨 무늬와 소매 안쪽 짜임, 셔츠의 옆구리 줄무늬를 확인한다. 상의 3벌과 A4의 원본은 `wardrobe-set/gallery-wardrobe.zip`에 들어 있다.
- [A4 뒤 칼라와 T06·T05 모자](wardrobe-set/collar-hats-comparison.png)에서 칼라의 골과 비행모 가죽이 끊기지 않는지 확인한다. 모자 원본은 `wardrobe-set/base.glb`에 있다. 곰 귀 보닛은 앞단과 몸판에 각각 기존 꽈배기와 잔짜임 재질을 쓴다.

무릎을 다시 손볼 때는 기본 착장과 D2의 롤업 청바지(`bottom_cuffed`), A3·B1·B2·B3·B4·C3·D1·D3에서 드러나는 다리(`FigureBase`)에도 반영한다.

UV나 무릎을 보정한 모델과 UV가 바뀐 상의·모자 선택 이미지는 `public/models/closet/v5/`에 둔다. 하의와 신발 이미지는 기존 경로를 유지한다. [closet.ts](../../src/entities/character/model/closet.ts)의 `closetModel`과 `closetThumbnail`이 내보내기와 실제 착용에 쓰는 경로를 함께 정한다.

저장소 루트에서 다음 순서로 실행한다.

1. Node.js 26과 unzip으로 `node scripts/character-closet/pack.mjs`를 실행한다. `wardrobe-set/gallery-wardrobe.zip`의 A1~D4도 변환하면서 기본 모델과 58개 관절과 12개 동작이 일치하는지 검사한다. 의상 파일을 그대로 두고 몸과 파츠만 다시 나눌 때는 `--parts-only`를 붙인다.
2. `wardrobe-set/S03.blend`를 수정했다면 `node scripts/character-closet/balloon.mjs`로 벌룬 팬츠를 내보낸다. Blender 실행 경로는 환경 변수 `BLENDER`로 지정할 수 있다.
3. Playwright Chromium을 설치한 뒤 `node scripts/character-closet/thumbnails.mjs --all`로 선택 이미지를 만든다. 배포된 파일을 교체하면 모델과 이미지의 캐시 경로도 갱신한다.
