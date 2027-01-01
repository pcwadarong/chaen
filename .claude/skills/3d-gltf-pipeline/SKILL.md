---
name: 3d-gltf-pipeline
description: chaen의 3D 장면에서 GLB 모델·텍스처를 수정·최적화할 때 지켜야 할 이름 조회 제약, gltf-transform 금지 목록, KTX2/Basis 텍스처 압축 절차를 다루는 스킬. "GLB 최적화", "모델 압축", "텍스처 최적화", "3D 에셋 수정", "gltf-transform", "KTX2", "basis", "VRAM 줄이기" 요청 시 트리거한다. 런타임 화질·DPR·로딩·장면 전환은 3d-scene, 로비를 굽는 일은 3d-baked-room을 쓴다.
---

# Gltf-Pipeline — GLB/텍스처 수정 시 이름 조회 안전 규칙

공간이나 소품을 바꿀 때는 [공통 재질표](../3d-scene/references/materials.md)에서 재사용할 재질을 먼저 찾고, [제작과 최적화 순서](../3d-scene/SKILL.md#3d-제작과-최적화)에 따라 디테일 구현 후 삼각형을 줄이고 화면을 비교한다.

chaen 런타임은 GLB 안의 메시/노드를 **정확한 이름 문자열로 조회**한다. gltf-transform 같은 최적화 도구는 기본적으로 노드를 병합·리네임하므로, 절차를 따르지 않으면 빌드는 성공하는데 런타임에서 조용히 머티리얼이 안 붙거나 메시가 사라진다.

> chaen GLB의 이름과 금지 함수는 이 문서가 단일 출처다. 삼각형 예산, 압축 방식 고르기처럼 어느 레포에서나 같은 기준은 전역 `3d-build` 스킬의 `references/assets.md`에 있다. 엔진을 PlayCanvas로 바꿔도 이름으로 찾는 규칙은 그대로다(`3d-scene`의 `references/playcanvas-migration.md`).

## Step 1: 이름 조회 의존 목록부터 확인한다

수정 대상 GLB가 아래 파일들이 참조하는 이름을 포함하는지 먼저 grep한다:

```bash
grep -rn "laptop_screen\|frame_screen\|laptop_cover\|laptop_logo" src/
```

현재 알려진 이름 조회 지점 (파일별로 정확히 분리 — 어디를 고쳐야 하는지가 달라진다):

| 파일                                                        | 조회하는 이름                                                                                                                                                                                                 | 용도                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `entities/character/lib/use-character-materials.ts`         | `body` `face` / `brows` `eyebrow` `hair` / `inner` `neck_collar` `outer` `pants` `ribon` `sock` / `headphone_band` `headphone_housing` `headphone_pads` `heart` `laptop` `laptop_cover` `shoes` `shoes_strip` | ORM 텍스처 주입 (skin/hair/outfit/gear 4집합) |
| ″                                                           | `laptop_screen`                                                                                                                                                                                               | 런타임 모니터 texture 주입                    |
| `entities/character/model/prepare-character-instance.ts`    | `laptop` `laptop_screen` / `brows` `eyebrow` / `hair` / `outer` `pants` `ribon` / `heart`                                                                                                                     | contact 숨김·양면화·tint·초기 비표시          |
| `entities/character/model/use-character-instance.ts`        | `heart` `laptop` `brows` `eyebrow` `face`                                                                                                                                                                     | node 참조 수집                                |
| `entities/scene/lib/use-scene-prop-materials.ts`            | `frame_screen`                                                                                                                                                                                                | ORM 제외 + 액자 이미지 주입                   |
| `widgets/village/model/playcanvas/load-village-exterior.ts` | `village_gallery.glb`의 `gallery`, `board`                                                                                                                                                                    | 갤러리와 방명록을 각각 마을에 배치            |

`widgets/gallery-room/model/playcanvas/create-playcanvas-room.ts`는 `wood__tex`, `wood__dtex`, `rug__tex`, `check__dtex`의 이름으로 전시실과 장식의 그림을 찾는다. `TEXCOORD_0`을 보존한다. 목재 원본의 `_LOD_UV`는 삼각형을 줄일 때만 쓰고 배포 전에 제거한다.

마을 건물의 원본은 부품별 `exterior.*` 재질과 첫 번째 UV를 보존한다. [외관 마감 기준](../3d-scene/references/materials.md)에 따라 `scripts/optimize-rooms.mjs`가 같은 메시의 부품만 묶고 두 번째 UV에 마감 번호를 넣는다. 배포본의 이 UV와 벽등 밝기를 담은 정점 알파를 삭제하지 않는다.

> **검증된 유령 이름 — 코드엔 있는데 GLB엔 없다.** 매칭이 안 되므로 동작에 영향은 없지만,
> 이 목록을 근거로 "이 이름이 살아있으니 안전하다"고 판단하면 안 된다.
>
> | 이름          | 있는 곳                                                                             |
> | ------------- | ----------------------------------------------------------------------------------- |
> | `laptop_logo` | `use-character-materials.ts`의 `GEAR_MESH_NAMES`                                    |
> | `monitor`     | `prepare-character-instance.ts`의 `CONTACT_HIDDEN_NODE_NAMES`                       |
> | `head`        | `use-character-instance.ts`의 `findCharacterNodeRefs` (`face` 폴백이 실제로 걸린다) |

**이 목록에 없는 새 메시 이름을 발견하면, 실제 소비 코드를 먼저 찾아 목록에 추가한 뒤 다음 단계로 간다.** 목록이 최신이 아닌 채로 최적화를 진행하지 않는다.

현재 `character.glb`의 실제 mesh 노드 22개 (변환 후 이게 전부 남아야 한다):

```
eye_left  eye_right  hair  headphone_band  headphone_housing  headphone_pads
body  brows  eyebrow  face  inner  neck_collar  outer  pants  ribon
shoes  shoes_strip  sock  laptop_cover  laptop_screen  laptop  heart
```

## Step 2: 절대 금지 함수 (모든 GLB 공통)

다음은 노드 병합/리네임을 일으키므로 **어떤 GLB에도 적용하지 않는다**:

- `flatten()` — 노드 계층을 평탄화하며 이름 있는 중간 노드가 사라질 수 있음
- `join()` — 여러 메시를 하나로 합쳐 개별 이름이 소멸
- `palette()` — 머티리얼을 팔레트 텍스처로 통합, 개별 머티리얼 참조 깨짐
- `instance()` — 동일 메시를 인스턴스화하며 원본 노드 구조 변경
- `simplify()`(전시실 셋은 예외: 메시마다 따로 줄이고 이름을 지키는 `scripts/optimize-rooms.mjs`만 쓴다) — 지오메트리 단순화 과정에서 메시 분리/병합 발생 가능
- 사전 정의된 `optimize` 프리셋 전체 — 위 함수들을 내부적으로 묶어 실행

`gltf-transform optimize` CLI 명령이나 `functions` API의 `optimize()` 헬퍼를 그대로 쓰지 않는다 — 반드시 개별 함수를 명시적으로 나열해 파이프라인을 구성한다.

## Step 3: 캐릭터(스킨드 메시) 추가 금지 목록

캐릭터처럼 스켈레톤 애니메이션이 있는 GLB는 위 공통 금지에 더해:

- `weld()` — 모프 타깃 seam 버텍스를 병합해 블렌드셰이프가 뭉개짐
- 단독 `quantize()` — POSITION/WEIGHTS를 공격적으로 양자화해 스키닝이 뒤틀림(양자화가 꼭 필요하면 스킨 관련 속성을 제외한 옵션으로만)

캐릭터 GLB에서 허용되는 안전한 방향(참고, 강제 아님): `dedup()`, `prune({keepAttributes:true})`(모프/스킨 속성 보존 옵션), 텍스처 압축, 무손실 계열 리샘플링.

## Step 4: 변환 후 검증

```bash
npx gltf-transform inspect <파일>.glb
```

- 변환 전/후 노드 이름 목록을 비교해 Step 1에서 확인한 이름이 전부 그대로 있는지 확인한다.
- 노드의 로컬 값이 아니라 **월드 변환**을 전후로 비교한다. 양자화가 부모 노드를 끼우거나 값을 바꿔도 화면 위치는 같아야 한다.
- 텍스처 샘플러의 `minFilter`가 밉맵을 쓰는 값(9987)인지 본다. 9729면 밉맵을 만들어도 쓰지 않아 멀리서 반짝거린다.
- 새 모델이 검게 보이면 금속도를 본다. glTF는 값을 안 적으면 1(금속)로 본다.
- 애니메이션 클립 개수와 duration이 변환 전후 동일한지 확인한다(런타임이 clip duration을 읽는 코드가 있다면 특히).

## Step 5: 텍스처 압축

텍스처를 굽거나 로더를 고치면 [references/ktx2.md](references/ktx2.md)를 먼저 읽는다. 조용히 틀리는 자리는 세 가지다.

- **압축보다 제거가 먼저다.** 런타임이 ORM으로 덮어쓰는 텍스처는 지운다
- baseColor는 ETC1S, **ORM과 normal은 UASTC**로 굽는다. ORM을 ETC1S로 구우면 채널이 서로 번진다
- 변환에 실패한 텍스처는 경고만 남기고 원본 포맷으로 통과한다. 전부 `image/ktx2`인지 확인한다

## Step 6: 캐시 버스팅 — `.vN` 파일명 버전

원본을 덮어쓰지 않는다. 내용이 바뀌면 파일명 접미사를 올린다: `character.glb` → `character.v2.glb`. `public/` 정적 파일은 Next가 콘텐츠 해싱을 하지 않으므로, 장기 캐시 헤더(`immutable`)를 걸려면 이 버전 접미사가 유일한 무효화 수단이다. 경로를 참조하는 모든 지점(경로 상수 파일, 프리로드 목록)을 새 버전 파일명으로 함께 갱신한다 — 파일만 바꾸고 참조를 안 바꾸면 이전 버전이 캐시되어 계속 서빙된다.

## 자가 확인

- [ ] 수정 대상 GLB가 참조하는 모든 이름 조회 지점을 grep으로 확인했는가? 새 이름을 발견했다면 목록에 추가했는가?
- [ ] `flatten`/`join`/`palette`/`instance`/`simplify`/`optimize` 프리셋을 쓰지 않았는가?
- [ ] 스킨드 메시(캐릭터류)에 `weld()`나 단독 `quantize()`를 쓰지 않았는가?
- [ ] 변환 후 `gltf-transform inspect`로 이름·애니메이션 클립 수/duration이 보존됐는지 확인했는가?
- [ ] KTX2 변환 전에 런타임 ORM으로 덮어써지는 죽은 텍스처를 먼저 제거했는가? 집합에 안 걸리는 노드(`eye_left`/`eye_right` 등)를 전수 확인했는가?
- [ ] normal map**과 ORM**을 ETC1S가 아니라 UASTC로 압축했는가?
- [ ] 변환 후 모든 texture가 `image/ktx2`인지 확인했는가? (실패가 warn으로만 남고 통과한다)
- [ ] transcoder/Draco 디코더를 `public/`에 self-host했는가? CDN을 참조하지 않는가?
- [ ] `KTX2Loader` 인스턴스가 하나이고 `detectSupport`가 최초 1회만 도는가? 두 번째 캔버스는 검증만 하는가?
- [ ] `useTexture` → `useKtx2Textures` 교체 후 UV 방향(`flipY`)과 `colorSpace`를 확인했는가?
- [ ] VRAM **바이트**를 전후 측정했는가(`info.memory`는 개수다)? Safari에서 확인했는가?
- [ ] 원본을 덮어쓰지 않고 `.vN` 접미사로 새 파일을 만들었는가? 참조하는 모든 경로를 갱신했는가?
