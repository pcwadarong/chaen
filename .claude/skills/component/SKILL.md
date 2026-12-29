---
name: component
description: chaen에서 새 UI 컴포넌트·화면을 구현할 때의 절차 스킬. "컴포넌트 만들어줘", "화면 구현", "UI 추가", "페이지 만들어줘", "버튼/카드/시트 컴포넌트", "관리자 화면" 요청 시 트리거한다. FSD 레이어 배치·Panda 토큰·접근성을 강제한다.
---

# Component — UI 컴포넌트·화면 구현

컴포넌트를 만들 때의 레이어 배치·구조·스타일·접근성 절차. 데이터 패칭이 필요하면 **`data-flow` 스킬**과 함께 쓴다.
`/admin` 화면이면 [references/admin-ui.md](./references/admin-ui.md)를 먼저 읽는다.
`<Canvas>` 안에서 그리는 것이면 이 스킬이 아니라 `3d-scene`을 쓴다. 캔버스를 감싸는 HTML은 둘 다 보고, 장면 위의 버튼과 창은 [3D 화면의 UI 규칙](../3d-scene/references/scene-ui.md)을 따른다.

> 규칙 기준: `AGENTS.md` §1(FSD 아키텍처), §2(프론트엔드·스타일링 규칙), §5(접근성). 여기선 **구현 순서와 패턴**만 다룬다.

## Step 1: 레이어·위치 결정 (FSD)

새 UI를 어디 둘지는 "누가 이걸 소유하는가"로 정한다.

| 대상                                           | 위치                                            |
| ---------------------------------------------- | ----------------------------------------------- |
| 재사용 원자 UI(버튼·인풋·시트)                 | `src/shared/ui/*`                               |
| 여러 화면이 공유하는 독립 UI 블록              | `src/widgets/{block-name}/ui/*`                 |
| 사용자 상호작용/비즈니스 로직이 있는 기능 단위 | `src/features/{feature-name}/ui/*` (+ `model/`) |
| 도메인 데이터를 렌더링하는 엔티티 UI           | `src/entities/{domain}/ui/*`                    |
| 페이지 컨테이너(화면 전체 조립)                | `src/views/{page-name}/ui/{PageName}.tsx`       |

- **기능 그룹핑 규칙**: 같은 도메인·상태 머신·라이프사이클을 공유하는 기능은 하나의 `features/` 슬라이스로 묶는다. 애니메이션 종류별로 슬라이스를 쪼개지 말고(나쁜 예: `play-character-blink`/`play-character-heart`), 상태를 공유하면 `character-animation/model/use-blink-animation.ts`+`use-heart-animation.ts`처럼 한 슬라이스 안에 모은다.
- **`spike/react-router/app/`은 라우팅/레이아웃/메타데이터만** — 실제 화면 UI는 위 레이어에 두고 `app/routes/{route}.tsx`는 해당 `views` 컨테이너를 렌더하는 얇은 진입점으로 유지한다.
- **추출 시점**: 같은 패턴이 3회 이상/거의 동일할 때만 공통화. 그 전엔 인라인(이른 추상화 금지).

## Step 2: 서버 코드와 브라우저 코드

- 서버 컴포넌트는 없다. 모든 컴포넌트가 서버에서 HTML로 그려지고 브라우저에서 다시 실행된다. `'use client'`는 효과가 없으므로 붙이지 않는다.
- DB나 비밀값을 읽는 코드는 `import 'server-only'` 파일에 두고 라우트의 `loader`나 `action`에서 부른다. 결과만 prop으로 넘긴다.
- 캔버스처럼 브라우저에서만 도는 컴포넌트는 `clientOnly`로 부르고 `SceneErrorBoundary`로 감싼다.

### 첫 화면의 요청을 나눈다

- `Suspense`는 기다리는 범위를 나눈다. 요청 자체를 늦추려면 탭을 선택하거나 화면에 들어올 때 해당 컴포넌트를 마운트한다. 무거운 코드는 동적 import로 분리하고 미리 마운트한 컴포넌트의 조회는 `enabled` 등으로 시작 시점을 정한다.
- 서버 HTML의 `fallback`, 이미지와 `preload`도 확인한다. React Router에서 `?lab=1`로 바로 들어갈 때 목록을 잠깐만 그려도 목록 GIF를 받는다. 그래서 `project-mode.tsx`는 `SceneLoadingShell`을 쓴다. 목록 모드와 WebGL 실패 시 대체 화면은 유지한다.
- [페이지 진입과 캐시](../../../AGENTS.md#페이지-진입과-캐시)를 직접 진입과 앱 안에서 이동할 때 모두 점검한다. 연구실에서는 노트를 열기 전까지 노트 전용 글 목록과 썸네일 요청이 없어야 한다.

### 서버와 첫 화면을 맞춘다

브라우저가 서버 화면을 이어받을 때 다르게 그리면 React 418이 나고 화면을 처음부터 다시 만든다. 운영에서만 드물게 나서 찾기 어렵다.

- **그리는 중에 `Date.now()`나 `new Date()`를 부르지 않는다.** 서버와 브라우저의 시계가 다르면 갈린다. 페이지가 `now`를 넘기고, 계속 흐르는 시각이 필요하면 `useIsHydrated() ? Date.now() : initialNow`로 쓴다(`src/views/admin-gallery/ui/admin-gallery-page.tsx`)
- **`Suspense` 안은 바깥보다 늦게 이어받는다.** 그 사이 바깥의 값(로그인 상태 등)이 바뀌면 서버에 없던 요소를 그린다. 값을 읽는 훅에서 `useIsHydrated`(`src/shared/lib/react/use-is-hydrated.ts`)로 막는다. Provider의 상태 하나로는 막지 못한다. 이어받는 때가 컴포넌트마다 다르다
- 화면에 보일 시각은 시간대를 고정해 만든다(`formatKoreanDateTime`)

## Step 3: 스타일 — Panda 토큰만

- Emotion·CSS Modules·`*.styles.ts` 금지. `css()`/`cva()`를 컴포넌트 파일에 co-locate.
- 크기, 간격, 자리, 글자 크기에 픽셀 하드코딩 금지. 글자를 키운 사람에게는 글자만 커지고 나머지는 그대로라 어긋난다. 테두리나 그림자처럼 커지면 안 되는 것은 px로 쓴다(`AGENTS.md` §2) — `src/shared/config/responsive.ts`의 `VIEWPORT_BREAKPOINTS`/`viewportMediaQuery`(panda.config.ts와 동기화됨)를 참조하거나 `token('breakpoints.sm')`/반응형 객체(`{base:'...', md:'...'}`) 사용.
- 외부에서 스타일을 얹는 유일한 통로는 `className` prop이다. margin/gap 같은 레이아웃 prop을 컴포넌트가 직접 받지 않는다 — 호출부가 `className`으로 감싼다.
- 조합(로컬 recipe + 외부 className)은 `cx(localRecipe, props.className)` 패턴으로.

```tsx
const styles = cva({
  base: { display: 'flex' },
  variants: { active: { true: { bg: 'primarySubtle' } } },
});

const Card = ({ active, className }: CardProps) => (
  <div className={cx(styles({ active }), className)} />
);
```

> **함정:** `cx`는 클래스를 이어 붙이기만 한다. 같은 속성이 겹치면 인자 순서가 아니라 **스타일시트에서 뒤에 있는 쪽**이 이기고 오류도 없다. `px: '4'`와 `px: '8'`이 겹치면 어느 순서로 넘겨도 `px_8`이 이긴다. 스타일 객체끼리는 `css(기본, 덮어쓸 것)`로 합친다. 클래스 이름만 받는 자리(공용 부품을 거쳐 그려지는 팝오버 트리거 등)는 덮어쓸 속성을 `'&&': { ... }`에 넣는다(`src/shared/ui/action-button/action-button.tsx`).

## Step 4: 접근성·마크업

- 불필요한 `div` 금지 — 의미 요소(`section`/`header`/`nav`/`ul`/`li`/`button`/`a`) 우선, 묶음만 필요하면 Fragment.
- 모든 인터랙티브 요소는 키보드(Tab/Enter/Space)로 접근 가능해야 한다.
- 포커스 아웃라인을 제거하지 않는다 — 고대비 포커스 상태를 유지한다.
- 동적 상태 변화는 `aria-live`, 텍스트 없는 콘텐츠는 `alt`/`aria-label`.

## Step 5: 개발 표준

- 모든 함수 선언은 `const` 화살표 함수.
- 모든 함수·훅에 **한국어 JSDoc**을 작성한다(파라미터·반환값 설명 포함).
- `@/...` alias만 사용.

## Step 6: 검증

```bash
pnpm check-types
pnpm lint
```

## 자가 확인

- [ ] 레이어 배치가 FSD 규칙(app/views/widgets/features/entities/shared)을 따르는가?
- [ ] 같은 도메인/라이프사이클을 공유하는 로직이 여러 features 슬라이스로 쪼개지지 않았는가?
- [ ] Panda 토큰만 썼는가(크기·간격·자리에 하드코딩 픽셀 없음)? `className` 외 레이아웃 prop을 노출하지 않는가?
- [ ] 의미 요소·`button`/`a`·키보드 접근성·포커스 아웃라인을 지켰는가?
- [ ] 그리는 중에 현재 시각을 읽지 않고, `Suspense` 안에서 바깥의 바뀌는 값을 그대로 쓰지 않는가?
- [ ] 같은 속성을 `cx`로 겹쳐 덮어쓰려 하지 않았는가?
- [ ] 모든 함수·훅에 한국어 JSDoc이 있는가?
- [ ] 불필요한 추상화 없이(3회 미만은 인라인) 작게 만들었는가?
