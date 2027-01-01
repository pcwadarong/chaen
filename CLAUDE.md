# CLAUDE.md

이 파일은 이 저장소에서 일하는 모든 모델(및 에이전트)의 진입점이다. **단일 출처는 `AGENTS.md`다** — 아키텍처(FSD), 스타일링(Panda CSS), 개발 표준, 테스트 버킷, PR/커밋 규칙, 접근성 기준은 전부 그 문서에 있다. 여기서는 그 규칙을 반복하지 않는다.

먼저 `AGENTS.md`를 전체 읽는다. 그다음 이 문서를 읽고, 작업 유형에 맞는 `.claude/skills/*/SKILL.md`를 트리거 문구로 찾아 함께 따른다(`component`, `data-flow`, `code-quality`, `test-strategy`, `3d-scene`, `3d-gltf-pipeline`, `3d-baked-room`, `pr-workflow`, `skill-creator`). 어느 레포에서나 같은 기준은 이 레포가 아니라 전역 스킬(개인 설정 레포)에 있다: 글쓰기 `writing`, 3D 일반 `3d-build`, 스킬 쓰는 형식 `skill-care`. 겹치면 이 레포의 스킬이 이긴다.

## 1. 컨벤션 — 지키는 것과 새로 더하는 것

페이지나 장면을 만들고 리뷰할 때는 [페이지 진입과 캐시](AGENTS.md#페이지-진입과-캐시)를 확인한다. 공통 UI 점검은 전역 `ui-build`에 있다.

`AGENTS.md`가 이미 규정한 것(반복하지 않음): FSD 레이어 배치, `app/`은 라우팅 전용, `const` 화살표 함수, 한국어 JSDoc, `@/...` alias, Panda CSS 토큰만 사용, `className` 외 레이아웃 prop 금지, Client/Server 컴포넌트 경계, Vitest 버킷 구분, 이모지 접두 커밋 타입, `docs/pr/` 구조, 한국어 커밋/PR.

코드베이스를 직접 읽으며 확인했고 `AGENTS.md`엔 없지만 실제로 강제되는 규칙(이 문서가 새로 추가):

- **쿼리 키는 반드시 `{domain}.all` prefix로 시작하고, 실제 조회 함수의 정규화 로직과 한 글자도 다르지 않아야 한다.** (`src/shared/lib/query/query-keys.ts` 기준 — `data-flow` 스킬 참조)
- **뮤테이션 후 캐시 갱신은 낙관적 업데이트가 기본이 아니다.** 서버가 id를 생성하거나 페이지를 clamp하는 도메인은 성공 후 결정적 재조회 → `setQueryData`(정확한 키) → `scope()` prefix `invalidateQueries({refetchType:'none'})`(형제 키) 패턴을 쓴다. 재조회 실패 시엔 `invalidateQueries`(기본 refetchType)로 자동 복구하는 경로를 반드시 둔다.
- **캐릭터 GLB(`character.glb`)에 대해 gltf-transform의 `flatten()`, `join()`, `palette()`, `instance()`, `simplify()`, `weld()`, 단독 `quantize()`는 절대 실행하지 않는다.** 런타임이 메시/노드를 정확한 이름으로 조회하기 때문이다(`use-character-materials.ts`, `prepare-character-instance.ts`). 이름이 바뀌거나 병합되면 조용히 깨진다(에러 없이 잘못된 메시에 적용).
- **3D 공간과 소품은 [AGENTS.md의 제작 순서](AGENTS.md#3d-제작-순서)와 [3d-scene의 공통 재질표](.claude/skills/3d-scene/references/materials.md)를 먼저 확인한다.** 나무, 쿠션과 천, 풀과 잎, 철과 황동 등은 기존 재질을 재사용한다. **나뭇결은 방명록과 갤러리 두 원본만 쓴다.** 그 밖의 재질을 새로 만들 때는 이유와 적용 범위를 공통 재질표에 남긴다.
- **3D 화면에 버튼이나 안내를 더하기 전에 [UI 규칙](.claude/skills/3d-scene/references/scene-ui.md)을 읽는다.** 장소마다 새로 만들지 않고 `src/entities/scene/ui`의 부품을 쓴다. 버튼은 할 일만 적어 그 물건 앞에서만 보이고, 다른 장소로는 방 앞쪽의 네모난 문간으로 걸어 나가거나 공용 메뉴(`SITE_MENU`)로 그 건물 앞에 간다. Lo-fi 화면은 함께 바꾸지 않는다.
- **3D 에셋 파일은 내용이 바뀔 때마다 `.vN` 접미사를 올린다** (`character.v4.glb` 등). `/public/` 파일은 콘텐츠 해싱이 안 되므로 immutable 캐시 헤더의 전제가 파일명 버전이다.
- **`⚡ perf:`는 유효한 커밋 타입이다(`.cz-config.js`/`commit-msg` 훅에 등록됨). 단, variation selector가 붙은 `⚡️`(U+26A1 U+FE0F)가 아니라 순수 `⚡`(U+26A1)여야 훅 정규식이 매치한다** — 시각적으로 구분이 안 되므로 이모지를 직접 타이핑하지 말고 `pnpm commit`(cz)으로 생성하거나 이 문서/`.cz-config.js`에서 복사한다.
- **이 저장소용 `gh` 명령은 기본 계정이 아니라 `env -u GITHUB_TOKEN gh`로 실행해 `pcwadarong` 개인 계정을 쓴다.**
- **글쓰기 에디터의 서식 도구, 본문, 미리보기는 npm 패키지 `chaeditor`다.** 고치려면 chaeditor 레포를 고쳐 배포한 뒤 버전을 올린다. 이 레포에 남은 것은 언어, 제목, 태그, 저장, 발행(`src/widgets/editor`)과 업로드 연결(`src/features/edit-markdown-adapter`)이다. 발행된 글은 서버가 `chaeditor/renderer`로 HTML을 만들고(`spike/react-router/app/render-markdown.server.tsx`), 브라우저는 이미지 확대처럼 동작이 있는 부품만 `chaeditor/renderer-client`로 연결한다(`app/islands`).
- **`spike/react-router/app/root.tsx`의 CSS 순서를 바꾸지 않는다.** `chaeditor/styles-lite.css` → `globals.css` → `styled-system/chaeditor-media.css` 순이다. 두 패키지가 같은 이름의 Panda 클래스를 써서, 순서가 바뀌면 에러 없이 반응형 규칙과 본문 간격이 덮인다. 세 번째 파일을 `globals.css` 안에서 `@import`해도 같은 문제가 생긴다.
- **`main`을 받으면 `pnpm install`부터 한다.** `styled-system/chaeditor-media.css`는 git에 없고 설치할 때 만들어진다. 기본 registry가 공개 npm이 아닌 컴퓨터에서는 새 chaeditor 버전이 조회되지 않을 수 있으니 `npm_config_registry=https://registry.npmjs.org/ pnpm install`로 실행한다.
- **`main`에 머지하면 chaen.work에 바로 배포된다(DB 마이그레이션 포함). 머지는 곧 배포이므로, 머지 전에 `spike/react-router/DEPLOY.md` 11번을 사용자와 함께 확인한다.** 특히 `PASSWORD_PEPPER`와 `BETTER_AUTH_SECRET`이 Worker 비밀값과 비밀번호 관리자 두 곳에 있는지 묻는다. 빠지면 방문자 비밀번호 기능이 모두 멈추고, 잃으면 모든 비밀번호를 확인할 수 없다.
- **로컬에서 CI와 동일한 타임존으로 테스트하려면 `TZ=UTC pnpm test:vitest`를 쓴다** — 로컬은 Asia/Seoul, CI는 UTC라 날짜 경계 테스트가 로컬에서만 통과하는 착시가 생긴다.

## 2. 이 코드베이스에서 약한 모델이 저지르는 실수 — 이름 붙이고, 막는 규칙과 짝짓기

| #   | 실수                                                                                                                            | 왜 그럴듯해 보이는가                                                      | 막는 규칙                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 새 기능을 애니메이션/동작 종류별로 잘게 쪼갠 `features/` 슬라이스로 만든다 (예: `play-character-blink`, `play-character-heart`) | "기능 하나 = 슬라이스 하나"가 직관적으로 느껴짐                           | 같은 도메인·상태 머신·라이프사이클을 공유하면 **하나의 슬라이스**로 묶는다 (`character-animation/model/use-blink-animation.ts`+`use-heart-animation.ts`). `AGENTS.md` §1, `component` 스킬 Step 1 |
| 2   | 새 쿼리 키를 만들며 `locale`을 빼먹는다 (`articles.feed({q, tag})`처럼)                                                         | 같은 리스트를 다른 언어로도 보여주는 것뿐이라 "같은 데이터"로 착각        | 데이터를 실제로 가르는 모든 파라미터는 키에 포함한다. `data-flow` 스킬 자가확인                                                                                                                   |
| 3   | 뮤테이션 성공 후 클라이언트에서 직접 캐시를 낙관적으로 수정한다 (`setQueryData`로 로컬 계산 결과를 밀어넣음)                    | React Query 튜토리얼의 기본 패턴이 낙관적 업데이트라 그게 "정석"이라 생각 | 서버 생성 id·페이지 clamp·삭제 표시 규칙이 있는 도메인은 성공 후 서버 재조회로만 캐시를 채운다. §1 두 번째 항목, `data-flow` 스킬                                                                 |
| 4   | 캐릭터 GLB를 gltf-transform `optimize()` 프리셋이나 `weld()`/`simplify()`로 압축한다                                            | "3D 에셋 최적화 = 압축 파이프라인 돌리기"가 일반적으로 맞는 말이라        | 캐릭터는 이름으로 조회되는 메시/노드가 있어 이 함수들이 이름을 지우거나 병합한다. §1 세 번째 항목                                                                                                 |
| 5   | Panda CSS 컴포넌트에 `margin`/`gap` 같은 레이아웃 prop을 직접 노출한다                                                          | 컴포넌트 라이브러리에서 흔한 API 모양이라 자연스러워 보임                 | 레이아웃은 호출부가 `className`으로 감싼다. `component` 스킬 Step 3                                                                                                                               |
| 6   | 새 컴포넌트에 `'use client'`를 습관적으로 붙인다                                                                                | Next.js 코드에서 흔히 보던 표시라 필요해 보임                             | React Router에서는 아무 효과가 없다. DB나 비밀값을 읽는 파일에 `import 'server-only'`를 쓴다. `AGENTS.md` Client/Server Strategy                                                                  |
| 7   | 성능 개선 커밋에 variation selector가 붙은 `⚡️ perf:`를 직접 타이핑한다                                                         | `⚡️`와 `⚡`가 시각적으로 구분이 안 돼서                                   | `.husky/commit-msg`는 정확한 바이트 매치(`⚡` U+26A1, FE0F 없음)를 요구한다 — 겉보기엔 맞는데 훅만 조용히 실패한다. `pnpm commit`(cz)으로 생성하거나 `.cz-config.js`에서 복사한다. §1             |
| 8   | `docs/pr/*.md`를 커밋에 포함하려다 diff에 안 잡혀서 당황한다                                                                    | 방금 만든 파일이 git 상태에 안 보이면 버그라고 생각하기 쉬움              | 저장소 gitignore 규칙 확인 후 의도된 것인지 먼저 판단 — 임의로 `-f` 강제 추가하지 않는다                                                                                                          |
| 9   | `gh` 명령을 기본 로그인 계정으로 실행해 조직 계정으로 PR/이슈를 만든다                                                          | `gh`는 기본적으로 환경의 `GITHUB_TOKEN`을 그대로 쓰는 게 정상 동작이라    | 이 저장소는 `env -u GITHUB_TOKEN gh`로 `pcwadarong` 개인 계정을 써야 한다. §1                                                                                                                     |
| 10  | 로컬에서 통과한 날짜 경계 테스트가 CI에서만 실패한다고 보고하며 "flaky"로 넘긴다                                                | 같은 코드가 로컬/CI에서 다르게 동작하면 인프라 문제로 치부하기 쉬움       | 로컬 타임존(Asia/Seoul)과 CI(UTC)가 다르다 — `TZ=UTC pnpm test:vitest`로 먼저 재현한다. §1                                                                                                        |
| 11  | 글쓰기 에디터를 고치려고 이 레포에 서식 도구나 미리보기 코드를 새로 만든다                                                      | 화면이 이 레포에 있으니 코드도 여기 있다고 생각하기 쉬움                  | chaeditor를 고쳐 배포하고 버전을 올린다. §1                                                                                                                                                       |
| 12  | 새 문법이 미리보기에 나오는 것만 보고 끝낸다                                                                                    | 같은 chaeditor가 그리니 발행된 글도 같을 것이라 생각하기 쉬움             | 누르는 부품은 `app/islands`의 표시와 연결이 있어야 발행된 글에서 움직인다. 새 부품이 생기면 둘 다 더하고 발행된 글에서 눌러 본다. §1                                                              |
| 13  | 3D 화면을 고치면서 장소 이름, 바로가기 버튼, 장소별 메뉴, 상자를 덧붙이거나 Lo-fi 화면까지 바꾼다                               | 버튼이 많고 두 화면이 닮아야 친절하다고 생각하기 쉬움                     | 장면이 먼저 보이게 하고 `3d-scene`의 `references/scene-ui.md`를 따른다. §1                                                                                                                        |

## 3. 산출물별 품질 기준 — 형용사 아닌 체크 가능한 조건

**컴포넌트/화면 구현**

- [ ] `pnpm check-types`, `pnpm lint`가 0 에러로 통과한다.
- [ ] 새 파일이 FSD 레이어 규칙의 표(`component` 스킬 Step 1)와 정확히 일치하는 위치에 있다.
- [ ] 새로 쓰거나 고친 줄에 **크기, 간격, 자리, 글자 크기**를 정하는 픽셀 값이 0개다. 테두리, 초점선, 1~2px 구분선, 그림자, 흐림, 움직이는 거리, 화면낭독기용 숨김, `0px` 기본값은 허용한다(`AGENTS.md` §2). 아래 명령으로 찾고, 한 줄에 테두리와 크기가 같이 있거나 변수로 조합한 값은 걸리지 않으므로 직접 본다.

  ```bash
  grep -nE '[0-9]px' <파일> | grep -vEi "border|outline|underline|shadow|blur|gradient|translate|var\(--|\[-?[12]px\]|'0px'"
  ```

- [ ] export된 함수/훅 수만큼 한국어 JSDoc 블록이 있다(1:1 대응, 파라미터·반환값 서술 포함).
- [ ] 인터랙티브 요소 전부가 키보드 Tab만으로 도달·조작 가능하다(마우스 없이 수동 확인).
- [ ] `className` 외의 레이아웃 관련 prop(margin/gap/padding)이 컴포넌트 시그니처에 없다.

**데이터 흐름(쿼리/뮤테이션) 추가**

- [ ] 새 쿼리 키가 `{domain}.all` prefix로 시작한다.
- [ ] `pnpm test:node`(키 정규화/안정성 테스트가 있다면)와 `pnpm test:dom:model`이 통과한다.
- [ ] 뮤테이션 성공 경로와 실패(재조회 실패) 경로 둘 다 캐시를 최종적으로 서버 상태와 일치시킨다 — 수동으로 뮤테이션 실행 후 새로고침 없이 화면이 갱신되는지 확인했다.
- [ ] 소비 컴포넌트의 훅 반환 필드명이 마이그레이션 전후로 하나도 바뀌지 않았다(diff에서 소비처 파일이 무변경이거나, 바뀌었다면 그 이유가 PR에 명시돼 있다).

**3D 장면 변경**

- [ ] 소품별로 어떤 재질을 재사용했는지 확인했고, 새 재질이 필요했다면 근거를 공통 재질표에 남겼다.
- [ ] 시안에 맞게 디테일을 구현한 뒤 삼각형을 최적화했다. 같은 구도의 전후 화면, 삼각형 수와 드로우콜을 비교했다.
- [ ] 새 캔버스가 `dpr`과 `frameloop`을 둘 다 정하고, 화면 밖에서 멈춘다.
- [ ] 장면 위의 UI를 바꿨으면 `references/scene-ui.md`의 「확인」을 했다.
- [ ] `3d-scene` 스킬의 「확인」을 했다. 안 본 기기는 "미실행"으로 적었다.

**3D 에셋 변경**

- [ ] `gltf-transform inspect`를 변경 전/후로 실행해 결과를 기록했다.
- [ ] 캐릭터 모델에 §1의 금지 함수 목록이 하나도 실행되지 않았다(스크립트 로그로 확인 가능).
- [ ] 파일명에 `.vN` 버전 접미사가 올라갔다.
- [ ] 브라우저에서 전 애니메이션 상태·blink·heart·outfit 틴트·`laptop_screen` 텍스처 적용을 육안으로 확인했다(자동 테스트만으로 완료 처리하지 않음).

**PR/커밋**

- [ ] 커밋 메시지가 `.husky/commit-msg` 허용 타입(`✨ feat:`/`🐛 fix:`/`♻️ refactor:`/`💄 style:`/`📝 docs:`/`🔧 chore:`/`🔥 remove:`/`🧪 test:`/`⚡ perf`/`⚙️ ci:`/`🧹 lint:`, variation selector 없는 정확한 이모지)로 시작하고 본문이 한국어다.
- [ ] `pnpm test:staged` 또는 `pnpm test:prepush`가 로컬에서 통과했다(husky 훅과 별개로 직접 실행해 확인).
- [ ] PR 문서가 `docs/pr/`에 `목적 → 설계 → Changes → 리뷰 포인트 → Test plan → 후속` 순서로 있다.
- [ ] PR 검수용 스크린샷, GIF, 영상은 `docs/pr/`에만 보관하고 커밋에서 제외했다. PR에 필요하면 GitHub에 직접 첨부한다.
- [ ] `gh` 관련 명령을 `env -u GITHUB_TOKEN gh`로 실행했다(개인 계정 확인).

## 4. 불확실할 때 — 정확한 에스컬레이션 규칙

1. **`AGENTS.md`에 규칙이 있는데 코드가 그걸 따르지 않는 것처럼 보인다** → 새로 쓰는 코드는 `AGENTS.md`를 따른다. 관련 실제 파일 2–3곳을 더 읽어 정말 다른지 확인하고, 다르면 사용자에게 한 줄로 보고한 뒤 문서와 코드 중 어느 쪽을 고칠지 확인받는다. 임의로 어느 한쪽을 "고치지" 않는다.
2. **캐릭터 GLB 등 되돌리기 어려운 자산 변경 작업 전** → `assets-src/` 또는 git 이력에 원본이 보존돼 있는지 먼저 확인한다. 없으면 진행 전에 사용자에게 알린다.
3. **기존 훅/컴포넌트의 반환 계약(필드명)을 바꿔야 할 것 같다** → 바꾸지 않고 끝낼 방법을 먼저 찾는다(어댑터, `select` 옵션 등). 정말 불가피하면 소비처 전체를 grep으로 찾아 함께 수정하고, PR에 왜 계약을 바꿨는지 명시한다.
4. **테스트가 로컬에서만 실패/통과하고 원인이 타임존·환경차로 의심된다** → 바로 "flaky"로 스킵하지 않는다. `TZ=UTC pnpm test:vitest`로 먼저 재현을 시도한다.
5. **git 커밋/PR/푸시, DB 스키마 변경, 의존성 제거/다운그레이드, 대량 삭제 같은 되돌리기 어렵거나 공유 상태에 영향을 주는 작업** → 세션 지침(되돌리기 어려운 작업 확인 규칙)에 따라 실행 전 사용자에게 확인한다. 이 문서의 어떤 조항도 그 확인을 생략하는 근거로 쓰지 않는다.
6. **어느 FSD 레이어에 둘지 애매하다(공유 UI인지 feature 전용인지 등)** → "누가 이걸 소유하는가"로 판단한다(`component` 스킬 Step 1 표). 그래도 애매하면 더 안쪽 레이어(`features`)에 두고 사용자에게 배치 근거를 한 줄로 보고한다 — 나중에 올리는(promote) 게 처음부터 잘못 낮춰 흩뿌리는 것보다 싸다.
7. **작업 범위가 원래 요청보다 커지고 있다(리팩터링까지 손대고 싶어진다)** → 손대지 않는다. 원래 요청만 완료하고, 눈에 띈 개선점은 "다음 작업 제안"으로 사용자에게 보고한다.
