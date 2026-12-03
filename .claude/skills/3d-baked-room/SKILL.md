---
name: 3d-baked-room
description: chaen 갤러리의 구운 방(로비, Commercial, Illustration, Photography)을 다시 굽고, 앱에 넣고, 굽기 결함을 찾아 고치는 절차. "다시 구워", "구운 방 이상해", "검은 줄/점선/얼룩", "방 새로 넣기", "빛 그림", "굽기 키트" 요청에 쓴다. 홈 화면 캐릭터 GLB 규칙은 3d-gltf-pipeline 스킬이다.
---

# 구운 방: 굽기, 넣기, 결함 잡기

한 줄 요약: **바뀐 것이 어느 단계인지 먼저 가르고, 그 단계부터만 다시 돌린다.** 한 시간 굽기는 모양이나 빛이 바뀔 때만 한다. 결함은 휴대폰으로 찾지 말고 블렌더 참고 그림과 앱 화면을 나란히 놓고 찾는다.

## 1. 전제: 어디에 무엇이 있나

| 무엇 | 자리 |
| --- | --- |
| 굽기 키트 (레포 밖, 비공개) | `~/Downloads/concept art/gallery-kit` |
| 방 파일 (배치 도구 localhost:4600 에서 저장) | `키트/rooms/<방>.json` |
| 굽기 단계 | `키트/bake/`: `prepare.mjs → build.py → bake.py → denoise.py → merge.py → export.py`, 한 번에 `굽기.sh` |
| 레포에 넣기 | `키트/bake/pack2.mjs <굽기폴더> <레포> <접두어> <버전>` |
| 블렌더 참고 그림 | `키트/bake/참고그림.py` |
| 소품 키트 | `키트/scripts/kit2.py`(Commercial), `kit3.py`(Photography), `kit4.py`(Illustration), `kit_lobby.py`(로비). 각각 키트 맨 위 `.blend`(굽기가 읽음)와 `assets/*.glb`(배치 도구가 읽음)를 함께 쓴다 |
| 앱의 방 정보 | 레포 `src/widgets/gallery-room/model/rooms/*-room-spec.ts` |
| 관리자 전개도 | 레포 `src/entities/gallery/model/hall-walls.ts` (`키트/bake/walls.mjs` 로 뽑음) |
| 점검 스크립트 | 이 스킬의 `scripts/` (모의 Supabase, 화면 찍기, 잘라 붙이기). 작품 대신 단색 그림을 만들어 올린다 |

파이썬은 numpy, scipy, pillow 가 있는 `PY=~/.cache/bake-venv/bin/python` 을 쓴다. 없으면 만든다:

```bash
python3 -m venv ~/.cache/bake-venv && ~/.cache/bake-venv/bin/pip install numpy scipy pillow
```

**무엇을 어떤 모양으로 만드나**(분담, 크기, 스타일, 색표, 굽기 때문에 지키는 모양 규칙, 꼭짓점 예산, 넘겨줄 파일)는 키트 맨 위의 `전시장 3D 제작 규칙.md` 에 있다. 새 소품을 만들거나 외부 모델을 받기 전에 읽는다. 이 스킬은 **굽고 넣고 고치는 절차**만 다룬다.

### 배치 도구(미리보기 창) 띄우기

```bash
open "$KIT/방 배치 도구.command"      # 또는: cd "$KIT/room-tool" && node server.mjs
# → http://localhost:4600 . 이미 떠 있으면 창만 연다
```

- 방 파일을 열고 저장하는 곳이다. 저장하면 `rooms/<방>.json` 이 바뀌고 이전 것은 `rooms/backup/` 에 남는다
- 배치 도구는 소품을 **`.glb`** 로 그리고, 굽기는 같은 키트의 **`.blend`** 로 굽는다. 둘이 어긋나면 미리보기와 구운 방이 달라진다
- 사용자가 회사 등 다른 사람 앞에 있으면 창을 띄우지 않는다. 띄우기 전에 묻는다

### 가구를 손으로 다듬을 때

스크립트(`kit4.py` 등)는 키트 파일을 **처음부터 다시 만든다.** 키트 `.blend` 를 블렌더로 열어 고쳐도, 다음에 스크립트를 돌리면 사라진다. 그래서 손으로 다듬는 가구는 따로 둔다.

| 경우 | 방법 |
| --- | --- |
| 새 가구, 또는 스크립트 가구를 통째로 바꿈 | 블렌더에서 다듬어 `.glb` 로 내보내 배치 도구에서 올린다(`assets/uploads/`, 방 파일에는 `upload/<파일>`). 굽기가 그대로 가져온다 |
| 스크립트 가구의 치수, 곡선만 조금 | `kit4.py` 의 숫자를 고친다. 손으로 고친 `.blend` 는 남지 않는다 |

#### 아직 없는 길: 배치 도구에서 블렌더로 갔다 오기 (사용자와 합의한 설계, 미구현)

사용자가 "블렌더로 열어줘"라고 하면 지금은 아래 순서를 손으로 한다. 나중에 만들 때도 이 설계를 따른다.

```
배치 도구에서 가구 고름 → [블렌더에서 다듬기] → 손질/<가구>.blend 를 블렌더 창으로 엶
→ 사용자가 고치고 Cmd+S → 서버가 저장을 알아채 미리보기 모델로 바꿔 화면에 반영
→ 굽기는 손질/ 의 가구를 스크립트 것보다 먼저 씀
```

1. **꺼내기:** 그 가구 묶음(`G_<가구>`)만 키트 `.blend` 에서 `키트/손질/<가구>.blend` 로 꺼낸다(이미 있으면 그 파일). 스크립트는 `손질/` 을 절대 건드리지 않는다
2. **열기:** `open -a Blender 키트/손질/<가구>.blend`. 사용자가 다른 사람 앞에 있으면 열기 전에 묻는다
3. **반영:** 저장되면 화면 없이 블렌더로 `손질/<가구>.glb` 를 내보낸다. 배치 도구 `scene.js` 의 소품 읽기와 굽기 `build.py` 의 `group()` 이 `손질/` 을 먼저 찾게 한다(구현 시)
4. **굽기:** 모양이 바뀌었으니 전체를 굽는다(2번 표). 여러 개를 모아 한 번에

구현할 자리: `room-tool/server.mjs`(꺼내기, 블렌더 열기, `fs.watch` 로 저장 감지, 내보내기), `room-tool/src/scene.js`(손질 모델 먼저, 다시 읽기), `bake/build.py` 의 `group()`(손질 파일 먼저). 지켜야 할 것: 앱이 이름으로 찾는 조각(`lampM_cap`, `wl_bulb`, `tf_photo` 등)은 이름을 바꾸지 않는다. 새 재질은 `SHADE` 에 없으면 평범한 칠이 된다.

올리는 `.glb` 규칙: 정면 -Y, 바닥 Z=0, 1=1m. 재질 이름이 칠 묶음을 정한다(`export.py` 의 `SHADE`: `cream`→satin, `pot`→ceramic 등). 색은 재질의 Base Color 를 점 색으로 옮긴다. 그림을 입힌 재질은 그림마다 `<이름>__tex` 로 묶인다.

## 2. 바뀐 것이 어느 단계인가 (가장 중요)

| 바꾼 것 | 다시 돌릴 단계 | 걸리는 시간 |
| --- | --- | --- |
| 시간대 섞는 비율, 색 (`times`), 검은 점 메우기 같은 후처리 | `merge.py` → `pack2` | 몇 분 |
| 메시를 나누거나 합치는 방식, 이름, 칠 묶음 (`export.py`) | `export.py` → `pack2` | 몇 분 |
| 앱의 재질, 반사, 방 정보 | 레포만 | 빌드 몇 분 |
| 물건 모양, 크기, 배치, 바꿔 끼우기, 조명 위치나 세기 | 전체 굽기 | 저화질 약 25분, 고화질 약 70분 |
| 물건 색만 (모양, 자리 그대로) | `export.py` → `pack2` | 몇 분 |

물건 하나를 바꿔 끼워도 전체를 다시 굽는다. 그 물건이 바닥과 벽에 지는 그늘, 주변에 튀는 빛이 다른 빛 그림에 들어 있어서다. 색만 바꿀 때는 빛 그림이 그대로라 굽지 않는다(빛 그림은 빛의 세기만 담고 색은 앱에서 곱한다).

```bash
cd "$KIT/bake"
# 전체 (저화질 시험): 결함 모양을 보는 데 충분하다. 잡음은 고화질에서 사라진다
PY=$PY SPP=24 SZ=1024 bash 굽기.sh "$KIT/rooms/<방>.json" /tmp/baked-room/bk_<방>
# 전체 (고화질): 기본값 SPP=512 SZ=2048
PY=$PY bash 굽기.sh "$KIT/rooms/<방>.json" /tmp/baked-room/bk_<방>
# 섞기만 / 내보내기만
$PY merge.py /tmp/baked-room/bk_<방>
/Applications/Blender.app/Contents/MacOS/Blender -b /tmp/baked-room/bk_<방>/scene.blend -P export.py -- /tmp/baked-room/bk_<방>
```

> **함정: `Blender -b -P` 는 파이썬 오류가 나도 종료 코드 0 이다.** `굽기.sh` 는 다음 단계로 넘어가 엉뚱한 결과를 만든다. 로그에서 `Traceback` 을 꼭 센다.

> **함정: 키트 `.blend` 를 블렌더에서 손으로 고쳐도 스크립트를 다시 돌리면 사라진다.** 스크립트가 `.blend` 와 `.glb` 를 처음부터 다시 쓴다. 손질은 아래 "가구를 손으로 다듬을 때" 의 길로 한다.

굽는 동안 그래픽카드를 쓰므로 두 방을 동시에 굽지 않는다. 앱 코드 작업은 그동안 병렬로 할 수 있다.

**일부 묶음만 다시 굽기:** `ONLY=room,frames,props,bare,figure` 중 바뀐 묶음만 준다. 예: 장식만 바뀌었으면 `ONLY=props` 로 `bake.py` 만 다시 돌리고 `denoise.py → merge.py → export.py` 를 잇는다. 벽과 바닥에 그늘이 지는 물건을 옮겼다면 `room` 도 같이 굽는다.

**정리:** `pack2.mjs` 는 같은 관의 옛 버전 파일을 레포에서 지운다(git 에는 지운 파일로 보인다). 굽기 폴더는 `/tmp/baked-room/bk_<방>` 으로 짓고, 넣은 뒤 `bash 정리.sh` 로 방마다 최신 하나만 남긴다. 키트는 로컬 git 이라 고치기 전 백업을 따로 두지 않는다.

## 3. 레포에 넣기

1. 배포된 파일과 내용이 다르면 **버전을 올린다**(`.vN`, public 파일은 이름이 캐시 무효화 수단). `node pack2.mjs <굽기폴더> <레포> <접두어> <새 버전>`
2. 옛 버전 파일을 `git rm` 하고 방 정보의 경로를 모두 바꾼다. 템플릿 문자열(`` `…${time}.v2.webp` ``)도 빠뜨리지 않는다: `grep -rn "<접두어>_.*v<옛 버전>" src`
3. 메시 이름 규칙(앱이 이름으로 재질을 고른다): `room__floor`, `room__wall`, `props__paint`, `props__<satin|ceramic|metal|woven>`, `<그림>__tex`/`__dtex`, `C01__cloth`, `snap__<물건 id>`(사진 자리), 빛나는 것(`wl_bulb`, `lampM_cap` …). 새 칠 묶음이 생기면 방 정보 `finishes` 와 그림(`maps`)을 같이 넣는다.

## 4. 결함 찾기: 나란히 놓고 본다

```bash
S=<레포>/.claude/skills/3d-baked-room/scripts
REPO=<작업 폴더> bash $S/serve.sh                                  # 빌드 + 모의 Supabase (SKIP=1 이면 빌드 생략)
cd $S && REPO=<작업 폴더> node shots.mjs <관 주소 이름> dawn,morning,sunset,evening
TOD=morning $BLENDER -b /tmp/baked-room/bk_<방>/scene.blend -P "$KIT/bake/참고그림.py" -- /tmp/baked-room/bk_<방> ref_morning
$PY $S/crop.py /tmp/baked-room/cmp.png <앱 화면>@x0,y0,x1,y1 /tmp/baked-room/ref/ref_morning.png@x0,y0,x1,y1
```

- 앱 화면은 2배 해상도(2880x1800)로 찍고 **구역마다 잘라 확대해서** 본다. 전체 화면만 보면 작은 점선은 안 보인다.
- **참고 그림에 없고 앱에만 있으면 굽기나 앱 문제**, 둘 다 있으면 설계(그대로 둔다). 예: 사진관 노을빛 덩어리는 둘 다 있어 설계였다.
- 다른 작업 폴더의 앱을 동시에 띄울 땐 `APP_PORT`, `MOCK_PORT` 를 바꾼다.
- 모의 Supabase 만 쓴다. 실제 Supabase 에는 쓰지 않는다.

## 5. 증상 → 원인 → 고치는 자리

| 증상 | 원인 | 고치는 자리 |
| --- | --- | --- |
| 작은 조각(테두리 관, 책장 모서리)에 검은 점선 | 빛 자리가 몇 칸뿐이라 경계 칸이 옆 물체 속이나 바닥 아래에서 빛을 잼 | `merge.py` 의 `despeckle` (자동). 그래도 남으면 그 조각을 없애거나 몸체에 합친다 |
| 좁은 틈이 검은 줄 (판자 사이, 방석 바큇살, 받침과 방석 사이) | 빛 그림 한 칸보다 좁은 골이 그늘로 구워짐 | 모양: 틈을 없애거나 얕고 넓게. 줄이 필요하면 색으로 긋는다 (`build.py` 의 `lined()`) |
| 판자마다 밝기가 다름 | 판자마다 빛 자리가 따로 | 한 장으로 짓기 |
| 조명 가까운 원기둥이 하얗게 넘치고 계단 무늬 | 빛원이 20cm 거리라 빛 그림이 넘침 | 빛 연결로 그 물체만 제외 (`build.py` 램프 `light_linking`) |
| 액자 속이 검은 네모 | 사진 면이 내보내기에서 빠짐 (`kind` 가 어느 묶음에도 안 걸림) | `build.py` 의 `kind()`, `export.py` 묶음 확인 |
| 바닥 넓은 면에 8cm 블록 얼룩 | WebP 압축이 굽기 잡음을 블록으로 뭉침 | `pack2.mjs` 에서 방 빛 그림만 압축 전 1.5px 흐림 (적용됨) |
| 타일 두 칸마다 같은 모양 얼룩 | 바닥 반사가 줄눈을 고르는 기준이 타일 면 밝기와 겹침 | 앱 `createReflectiveFloorPatch` 기준 (적용됨) |
| 방 구석에 머리카락 같은 점선 | 벽 모서리 점이 어긋나거나 가는 삼각형 | 벽 8cm 겹치기, 구멍 난 벽은 격자 칸 (적용됨) |

결함 하나를 고치면 **같은 패턴의 다른 자리**(다른 방, 같은 소품)를 찾아 같이 알린다.

## 6. 앱에 넣은 뒤 점검

- [ ] `pnpm check-types`, `pnpm lint`, `TZ=UTC pnpm test:vitest`
- [ ] 방 정보 테스트: 자리 순서 = `HALL_SLOT_IDS.<관>`, 시간대 파일이 public 에 있음
- [ ] 시간대 네 개 화면, 그 시간대 파일만 받는지(콘솔 오류 없음)
- [ ] 전에 고친 결함 자리를 확대해 전/후 비교
- [ ] 자리를 바꿨다면 관리자 전개도(`walls.mjs` 로 다시 뽑기). 새 자리는 **맨 뒤에** 붙여 저장된 배치 순서를 지킨다
- [ ] PR 본문 Test plan 에 실제 폰, Safari 는 안 봤으면 "미실행"

## 7. 하지 않는 것

- 공개 레포에 원본 `.blend`, 4K 텍스처, 키트 스크립트를 넣지 않는다
- 고화질 굽기를 결함 확인용으로 먼저 돌리지 않는다. 저화질로 모양을 보고, 고화질은 한 번
- 휴대폰 확인을 사용자에게 먼저 맡기지 않는다. 4번을 먼저 한다
