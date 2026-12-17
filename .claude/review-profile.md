# chaen 리뷰 프로필

전역 스킬 `pr-self-review`·`pr-follow-review`가 읽는다. 절차는 그쪽에 있고 여기엔 이 레포에서만 맞는 것만 둔다.
규칙 기준은 `AGENTS.md`, 품질 판단은 `code-quality`, 테스트는 `test-strategy`, 레이어는 `fsd_architect_reviewer` 에이전트.
리뷰어는 사람과 CodeRabbit(`.coderabbit.yaml`)이다. PR이 없으면 `pr-workflow`로 먼저 발행한다.

## 셀프 리뷰: 품질 검사표

| 분류              | 체크 항목                                                                                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **FSD 레이어**    | `app → views → widgets → features → entities → shared` 역방향 import가 없는가. feature가 도메인/생명주기 기준으로 묶였는가                                                                                                              |
| **Panda CSS**     | 크기·간격·자리에 하드코딩 px 없는가(테두리·그림자 등은 허용, AGENTS.md §2). `*.styles.ts` 분리 없이 co-location인가. `cx(localRecipe, props.className)` 병합인가                                                                        |
| **Server/Client** | `'use client'`가 실제로 state·effect·브라우저 API·`next/navigation` 때문인가. 스타일·정적 번역만이면 서버 컴포넌트로 남아야 한다. 단, `[locale]` 아래 `loading.tsx`·`not-found.tsx`는 반대로 클라이언트 컴포넌트여야 한다(AGENTS.md §2) |
| **React Query**   | 쿼리 키가 기존 팩토리와 정합한가. 뮤테이션 후 무효화 범위가 맞는가 (→ `data-flow` 스킬)                                                                                                                                                 |
| **타입 안전성**   | optional chaining으로 타입만 무마하지 않았는가. 맥락상 required면 준비 계층에서 검증 후 분기해야 한다                                                                                                                                   |
| **접근성**        | `getByRole`로 잡히는 시맨틱인가. 포커스 링·키보드 경로가 있는가 (→ `a11y_ux_auditor` 에이전트)                                                                                                                                          |
| **선언성**        | `useEffect` 최소화. 반복 로직이 훅/유틸로 빠졌는가                                                                                                                                                                                      |
| **죽은 코드**     | 미사용 export, 임시 로그, 참조되지 않는 상수                                                                                                                                                                                            |

## 받은 리뷰: 무시할 제안

- **포맷/스타일** — ESLint·Prettier·`lint-staged`가 이미 관리한다
- **`*.styles.ts`로 스타일 분리 제안** — AGENTS.md §2가 co-location을 강제한다
- **크기·간격에 하드코딩 px 도입** — 토큰이나 `rem`을 써야 한다. 반대로 **테두리·초점선·그림자의 px를 없애라는 제안**도 무시한다
- **`div` 래퍼 추가** — 시맨틱 HTML을 쓰라는 게 컨벤션이다
- **테스트를 구조에 결합시키는 제안** — 클래스명·DOM 중첩 단정은 금지 (`test-strategy`)
- **불필요한 메모이제이션** — 오버엔지니어링·과도한 훅 사용 지양

## 받은 리뷰: 꼭 반영할 것

- 널 체크 누락, optional chaining으로 타입만 무마한 자리
- FSD 레이어 역방향 import
- 쿼리 키 정합성 / 뮤테이션 후 무효화 누락 (`data-flow`)
- 접근성: 역할 없는 인터랙티브 요소, 포커스 트랩 누락, 키보드 경로 부재
- 타임존 의존 로직 (로컬 KST / CI UTC 차이로 CI에서만 깨진다)

## 검증

```bash
pnpm run check-types && pnpm run lint && pnpm run test:vitest
```

3D 런타임·브라우저 계약을 건드렸으면:

```bash
pnpm run test:browser:smoke
```

타임존 관련 지적을 반영했으면 CI 패리티까지:

```bash
TZ=UTC pnpm run test:vitest
```

## 커밋

커밋은 `pr-workflow` 스킬의 허용 타입 표를 따르고 `pnpm commit`으로 한다. 타입 이모지까지 표와 정확히 같아야 한다.
