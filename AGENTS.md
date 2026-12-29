# AGENTS.md

This document defines the core engineering principles, architectural rules, and workflow protocols for the AI Agent. Adherence to these rules ensures high code quality, maintainability, and consistency across the project.

## 1. Architecture: Feature-Sliced Design (FSD)

The project follows FSD principles integrated with Next.js App Router best practices. **Core Philosophy:** Group by **Domain** and **UX Slice**, not by technical type or name.

### Layer Definitions

- **`app/`**: Routing layer. Contains only layouts, metadata, and root providers.
- **`src/views/`**: Page-level business logic and main layout (Container role).
  - _Structure_: `src/views/{page-name}/ui/{PageName}.tsx`
- **`src/widgets/`**: Independent, self-contained UI blocks (e.g., `GlobalNav`, `Sidebar`).
- **`src/features/`**: **User Interaction & Business Logic Units.**
  - **Grouping Rule**: Features sharing the same domain, state machine, or lifecycle must be unified into a single slice.
  - **BAD**: `features/play-character-blink`, `features/play-character-heart` (Fragmented)
  - **GOOD**: `features/character-animation/model/use-blink-animation.ts`, `features/character-animation/model/use-heart-animation.ts`
- **`src/entities/`**: Domain entities, data models, and domain-specific rendering logic.
  - _Technical utils_ (e.g., `apply-materials`) live here (e.g., `entities/character/lib`) or in `shared/lib`.
- **`src/shared/`**: Reusable UI (Atomic), generic utilities, types, and assets.

### 3D 제작 순서

마을, 갤러리, 연구실의 공간과 소품을 만들거나 고칠 때는 [3d-scene](.claude/skills/3d-scene/SKILL.md)과 [공통 재질표](.claude/skills/3d-scene/references/materials.md)를 먼저 읽는다. 스킬이 자동으로 표시되지 않아도 이 경로에서 읽는다.

1. **같은 재질은 재사용한다.** 나무, 쿠션과 천, 풀과 잎, 철과 황동 등 금속, 돌을 포함해 기존 모델과 재질 설정부터 찾는다. 색이나 크기, 렌더러가 달라져도 같은 원본을 쓴다. 기존 재질로 표현하기 어려운 경우에만 새로 만들고, 그 이유와 적용 범위를 공통 재질표에 남긴다.
2. **이미지 시안 생성 → 디테일까지 3D 구현 → 삼각형 최적화** 순서로 작업한다. 이미 선택한 시안은 그대로 쓰고, 기존 장면을 다듬을 때는 변경 전 화면부터 찍는다.
3. **새 에셋과 기존 에셋 모두 최적화한다.** 어느 각도와 동작에서도 보이지 않고 그림자나 반사에도 쓰이지 않는 뒷면·내부 면과 중복 형상부터 걷어낸다. 실제 화면 크기와 배치 개수에 비해 삼각형이 적절한지, 같은 수로 실루엣과 베벨을 더 잘 살릴 수 있는지 본다. 같은 시간, 구도, 화면 크기에서 전경과 근접 화면을 비교하고 전후 삼각형 수, 드로우콜, 눈에 보이는 차이를 남긴다.

### 3D 화면의 UI

장면 위에 버튼, 안내, 창을 얹을 때는 [3D 화면의 UI 규칙](.claude/skills/3d-scene/references/scene-ui.md)을 먼저 읽는다. 평소에는 위쪽 줄만 보이고, 할 일은 그 물건 앞에 섰을 때 아래 가운데에 버튼 하나로 보인다. 메뉴는 넓은 화면에서 위쪽 줄에 펼치고 좁으면 설정 창에 넣으며, 누르면 마을의 그 건물 앞에 선다. 방에서는 앞쪽의 네모난 문간으로도 걸어 나간다. 모든 장소가 `src/entities/scene/ui`의 같은 부품을 쓴다. 3D의 모양을 고치면서 Lo-fi의 모양을 바꾸지 않는다.

### 3D 가구 치수

걸어 다니는 캐릭터가 쓰는 의자와 책상은 골반과 어깨 높이에 맞춘다. 기준값은 [figure-dimensions.ts](src/entities/walker/model/figure-dimensions.ts)에서 관리한다. 새 가구에는 아래 숫자를 복사하지 말고 `SEAT_HEIGHT`와 `DESK_HEIGHT`를 가져와 쓴다.

기본 배율에서 발바닥이 닿는 바닥을 0으로 잡는다. 골반은 `FIGURE.hip`(0.38), 어깨는 `FIGURE.shoulder`(0.72)다.

| 측정 위치            | 계산식                                                              | 기본 높이 |
| -------------------- | ------------------------------------------------------------------- | --------: |
| 좌판 윗면(쿠션 포함) | `SEAT_HEIGHT = FIGURE.hip + 0.08`                                   |      0.46 |
| 책상 상판 윗면       | `DESK_HEIGHT = SEAT_HEIGHT + (FIGURE.shoulder - FIGURE.hip) + 0.08` |      0.88 |

- **배율**은 캐릭터와 가구를 같은 좌표계로 맞춰 한 번만 적용한다. 예를 들어 갤러리처럼 캐릭터에만 0.8배를 적용한 장면에서 새 가구의 목표 높이는 좌판 0.368, 상판 0.704다. 둘이 같은 부모의 배율을 물려받으면 다시 곱하지 않는다.
- **배치**할 때는 모델 원점을 확인한다. [마을 벤치](src/widgets/village/model/playcanvas/add-village-nature.ts)는 널 아랫면이 원점이라 바닥에서 `SEAT_HEIGHT - 널 두께`만큼 올린다. [연구실 책상](src/widgets/project-lab/model/lab-walk.ts)은 상판 윗면이 원점이라 바닥에서 `DESK_HEIGHT`만큼 올린다.
- **검수**할 때는 캐릭터를 가구 옆에 세워 높이를 보고, 좌판과 충돌 경계가 맞는지 확인한다. 앉는 자세를 구현할 때는 엉덩이가 좌판에 닿고 무릎이 상판 아래에 들어가며 손이 작업면에 닿는지 확인한다.

---

## 2. Frontend & Styling Rules

### Development Standards

- **Framework**: Next.js App Router.
- **Syntax**: Use `const` for all function declarations unless `function` is strictly required.
- **Clean Code**:
  - Prohibit unnecessary `div` wrappers; use Semantic HTML elements.
  - No dead code, unused exports, or temporary logs in production-ready commits.
  - Use Path Aliases (`@/...`) exclusively; avoid long relative path chains.
  - Provide detailed **JSDoc in Korean** for all functions and hooks.

### Styling with Panda CSS

- **System**: Exclusively use Panda CSS. Do not introduce Emotion or CSS Modules.
- **Responsive Design**: **Never hardcode pixel values for layout**: width, height, spacing, position, font size. Use tokens or `rem` so they scale with the user's font size. Breakpoints come from `src/shared/config/responsive.ts` (synced with `panda.config.ts`).
  - _Allowed in px_: borders, outlines, underlines, dividers of 1-2px, shadows, blur, movement distance, visually hidden elements, and `0px` fallbacks. These must not grow with the font size.
  - _Usage_: Use `token('breakpoints.sm')` or responsive object syntax: `{ base: '...', md: '...' }`.
- **Co-location**: Declare styles (`css()`, `cva()`) within the component file. Do not use separate `*.styles.ts` files.
- **Extensibility**: Only the `className` prop is permitted for external style overrides.
- **Composition**: Merge styles using the `cx(localRecipe, props.className)` pattern.
  - `cx` only concatenates class names. When both sides set the same property, the stylesheet order decides, not the argument order, and nothing warns. Merge style objects with `css(base, override)`, or raise the specificity with `'&&'` when only a class name is available.
- **Layout**: Do not add layout props (e.g., `margin`, `gap`) to components; handle offsets via `className`.

### 페이지 진입과 캐시

- **진입할 때는 첫 화면을 그리고 첫 조작을 받는 데 필요한 코드, 데이터, 에셋만 요청한다.** 나머지는 영역별 `Suspense`와 가벼운 대기 화면으로 나눈다. 요청 시점은 [component의 진입 점검](.claude/skills/component/SKILL.md#첫-화면의-요청을-나눈다)에 따라 따로 제어한다.
- **다시 쓸 데이터와 에셋은 캐시한다.** 조회 조건과 사용자별 접근 범위에 맞춰 키, 유효 시간, 변경 후 갱신 방법을 정한다([data-flow](.claude/skills/data-flow/SKILL.md)). 장기 캐시하는 공개 에셋은 내용이 바뀌면 URL의 버전이나 해시를 바꾼다.
- **브라우저의 Network에서 확인한다.** 캐시를 비운 채 주소로 직접 들어가 첫 조작 전 요청과 전송량을 본다. 캐시를 켜고 다시 들어가 같은 파일을 중복 전송하지 않는지, 변경한 내용은 새로 보이는지 확인한다.

### Client/Server Strategy

- **`use client`**: Apply only for State, Effects, Browser APIs, `next/navigation`, or complex portal/focus management.
- **Server-First**: Components used solely for styling or static translations (`next-intl`) must remain Server Components.
  - _Exception_: `loading.tsx` and `not-found.tsx` under `src/app/[locale]` must be Client Components. They receive no `params`, so a server-side next-intl call reads `headers()` for the locale and silently drops every page under that route segment out of static generation. The build output still marks those pages as static (`●`); only `next build --debug` prints the reason. `src/app/[locale]/locale-client-boundary.test.ts` guards this.
- **No `loading.tsx` above static pages**: It wraps the page in a Suspense boundary, so the title and body arrive hidden and only appear after JavaScript runs, and `notFound()` answers 200 instead of 404. Put it only next to routes that render per request (search, tag, guest, gallery).

---

## 3. Test Writing Rules

### Environment Selection (The "Lowest Cost" Contract)

The Agent must evaluate the code dependencies to enforce the most efficient test environment.

- **Node Environment (`@vitest-environment node`)**:
  - **Contract**: Ensures consistency of pure data transformations and logic.
  - **Trigger**: Any logic not referencing Browser APIs (`window`, `document`, `HTMLElement`, etc.).
  - **Targets**: Route Handlers, Server Actions, Utility functions (Slug, Date, Formatting), and Cache Key logic.
- **JSDom Environment (`@vitest-environment jsdom`)**:
  - **Contract**: Ensures correct UI rendering and basic event wiring within the DOM.
  - **Trigger**: React components, hooks with `useEffect`, or logic requiring DOM manipulation.
  - **Strategy**: Isolate complex logic into pure functions (tested in Node) and keep JSDom tests focused on "wiring."
- **E2E (Playwright)**:
  - **Contract**: Guarantees runtime behavior across real browser engines.
  - **Targets**: Focus traps, Portals, Selection/Caret control, and actual Scroll/Resize interactions.

### Test Description Protocol (Contract-based)

Test descriptions must describe a **Contract between State and Result**, not an action log.

- **Format**: Under **[Condition/Context]**, **[Subject]** must **[Expected Behavior/State Change]**.
- **Examples**:
- **BAD**: "Saves user info."
- **GOOD**: "When valid user data is submitted, the 'user' state in the store must be updated with the provided payload."
- **GOOD**: "Clicking the 'Publish' button must trigger form validation; upon success, the 'Save Complete' toast must be rendered."

### Test Structure Maintenance

- **Coverage Check**: Before closing substantial test refactors, run coverage for the touched area or the full Vitest suite when stability work is involved. Treat coverage regressions as signals to inspect missing contracts, not as numeric goals to game.
- **Script Taxonomy**:
  - `pnpm run test`: The full regression entry point. It must run every Vitest bucket and the main Playwright suite in sequence.
  - `pnpm run test:vitest`: All Vitest buckets only. Use this when changing unit, hook, route, or jsdom contracts without touching real-browser behavior.
  - `pnpm run test:node`: Pure logic only. Files explicitly marked with `@vitest-environment node` belong here.
  - `pnpm run test:dom:model`: Light jsdom contracts for non-Node `*.test.ts` files. This bucket exists for DOM-adjacent model/hook wiring that is still cheap to run.
  - `pnpm run test:dom:ui`: General jsdom component contracts for non-heavy `*.test.tsx` files. This is the default bucket for ordinary React rendering and event wiring.
  - `pnpm run test:dom:heavy`: Intentionally small Vitest bucket for the known expensive editor-style jsdom suites listed in `scripts/run-vitest-group.mjs`. Add a file here only when runtime cost is consistently high, not because the feature feels important.
  - `pnpm run test:browser`: Main Playwright regression suite. Use for real browser contracts such as focus management, portal layering, canvas/browser-event integration, actual scroll roots, and viewport repositioning.
  - `pnpm run test:browser:smoke`: Minimal public-entry smoke only. Keep this fast and small enough for frequent CI use.
  - `pnpm run test:browser:headed`: Local visual debugging run for Playwright.
  - `pnpm run test:browser:debug`: Interactive Playwright debugging session.
  - `pnpm run test:staged`: Fast pre-commit Vitest run for staged code only. Use this to keep commit hooks short; it is not a substitute for full regression.
  - `pnpm run test:prepush`: Pre-push gate. It should stay lighter than `pnpm run test` and focus on full Vitest plus browser smoke.
  - `pnpm run test:coverage`: Coverage-only Vitest run. It must exclude Playwright specs and execution harness files so the report reflects product contracts rather than browser fixtures.
- **Bucket Intent**:
  - `node / dom:model / dom:ui / dom:heavy` are execution-cost buckets, not architectural layers.
  - If a test needs browser globals only because logic and rendering are tangled, prefer extracting a pure helper or hook first instead of promoting more files into heavier buckets.
  - A file should move from `dom:ui` to `dom:heavy` only when repeated full-suite runs show it is one of the dominant slow files.
- **Playwright Tiering**:
  - `test:browser:smoke` is reserved for fast public-entry contracts and must stay small.
  - `test:browser` owns the broader runtime regressions.
  - Do not place the same browser contract in both smoke and the main browser suite with duplicated spec intent.
- **Selector Discipline**:
  - Prefer `getByRole`, `getByLabelText`, and visible text queries first.
  - Use `data-testid` only for non-accessible structural seams, mocked 3D/portal boundaries, or elements without stable semantics.
  - Avoid assertions on Panda class output, incidental DOM nesting, or visual-only wrappers unless the class merge itself is the API under test.
- **UI Constraint Guardrail**:
  - Tests must not freeze incidental layout decisions such as exact wrapper structure, arbitrary class names, or non-contract styling.
  - Variant/data attributes may be asserted only when they are deliberate public state markers.
- **Hook and View Split**:
  - When a component test starts stubbing `IntersectionObserver`, `ResizeObserver`, `requestAnimationFrame`, scroll containers, or repeated callback wiring, first ask whether that logic should move into a dedicated hook/model helper.
  - After extraction, move pure branching and callback composition to Node tests, keep hook wiring in focused hook/jsdom tests, and leave component tests to rendering and integration seams.
- **Test Stability**:
  - Tests must stub required browser globals explicitly rather than relying on environment accidents.
  - Coverage runs are part of stability verification, so tests should pass both in normal Vitest runs and under `--coverage`.
- **Scattering Rule**:
  - Co-located tests are preferred, but when a slice accumulates many one-off files with the same setup burden, consolidate by contract boundary rather than by implementation detail.
  - Browser specs should stay grouped under `tests/browser` and named by user-facing contract, not by internal hook name.
- **Language Quality**:
  - Test titles should use domain terms, state conditions, and expected outcomes.
  - Avoid vague labels such as "works", "renders", "handles click", or "shows correctly" unless the missing condition and result are spelled out in the same sentence.

---

## 4. Workflow & PR Protocol

1.  **Iterative TDD**: Write one test -> Implement one logic unit -> Repeat.
2.  **Commit Granularity**: Divide work into meaningful, logical units. Seek user confirmation and suggest [commit message + 1-3 line description] after each unit.
3.  **PR Documentation**: Maintain markdown files in `docs/pr/`. The document records **why**, not what — the diff already shows what changed. The primary reader is the author three months later.
    - **Structure**: `## 목적` -> `## 설계` -> `## Changes` -> `## 리뷰 포인트` -> `## Test plan` -> `## 후속`
    - **`## 설계` is the core.** State the reasoning behind each decision and why the alternative was rejected — "B로 하면 X가 깨져서 A로 했다", not "A로 했다".
    - **`## Changes` must include what was deliberately _not_ changed**, with the reason. This pre-empts the reviewer's "why wasn't this done?".
    - **`## 후속` must state what it is waiting on**, not just "나중에 함".
    - **Omit trial and error.** Reverted attempts, commit reshuffles, and intermediate wrong judgments do not belong. Results and their grounds only.
    - Use tables and code blocks so the document can be skimmed. Detailed design docs live elsewhere — link them at the top and keep the PR body a summary.
    - Full template and writing rules: `.claude/skills/pr-workflow/references/body-template.md`
4.  **Language**: Commit messages and PR summaries must be in **Korean**.

---

## 5. Accessibility (A11y) Standards

- **Semantic HTML**: Prioritize native elements over ARIA roles.
- **Keyboard Access**: All interactive elements must be accessible via `Tab`, `Enter`, and `Space`.
- **Visual Cues**: Never remove focus outlines; ensure high-contrast focus states.
- **Screen Readers**: Use `aria-live` for dynamic status updates and provide `alt`/`aria-label` for all non-text content.

---

## 6. Subagent Orchestration

Use specialized subagents explicitly:

- code-mapper → trace code paths and dependencies
- fsd_architect_reviewer → validate architecture
- a11y_ux_auditor → accessibility and UX checks
- db_guardian → database validation when needed
- implementer → apply minimal code changes and write commit message
- test_writer → generate tests
- pr_writer → generate PR documentation

Execution rule:

- Always analyze before modifying
- Prefer minimal changes over refactoring
