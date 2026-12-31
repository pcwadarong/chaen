export const RABBIT_GREETING = 'village.rabbit';

const KEY = 'chaen.onboarding.v1';
const LEGACY_KEY = 'chaen.village.guide.v1';

// 쓰기만 막힌 경우에도 저장소 원문이 바뀌면 다른 탭의 변경과 초기화를 우선합니다.
let tab: { raw: string | null | undefined; steps: Set<string> } | undefined;

/** 깨진 목록은 없는 것으로 보고, 배열에서는 다른 안내의 유효한 문자열을 살립니다. */
const parseSteps = (raw: string | null) => {
  if (raw === null) return;
  try {
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value))
      return value.filter((step): step is string => typeof step === 'string');
  } catch {
    return;
  }
};

/** 매번 최신 목록을 읽고, 예전 토끼 기록은 새 목록을 저장한 뒤에만 지웁니다. */
const syncSteps = (add?: string) => {
  let raw: string | null;
  let legacy: boolean;
  try {
    raw = window.localStorage.getItem(KEY);
    legacy = window.localStorage.getItem(LEGACY_KEY) === '1';
  } catch {
    tab = { raw: undefined, steps: tab?.steps ?? new Set<string>() };
    if (add !== undefined) tab.steps.add(add);
    return tab.steps;
  }

  const saved = parseSteps(raw);
  const steps = tab?.raw === raw ? tab.steps : new Set(saved);
  if (legacy && !saved) steps.add(RABBIT_GREETING);
  if (add !== undefined) steps.add(add);

  tab = { raw, steps };
  if (legacy || add !== undefined) {
    const next = JSON.stringify([...steps]);
    try {
      window.localStorage.setItem(KEY, next);
      tab.raw = next;
      if (legacy) window.localStorage.removeItem(LEGACY_KEY);
    } catch {
      // 용량이 부족하거나 쓰기가 차단되면 현재 탭에서만 기억합니다.
    }
  }
  return steps;
};

/** 이 브라우저에서 해당 안내를 이미 마쳤는지 확인합니다. */
export const hasOnboardingStep = (id: string): boolean => syncSteps().has(id);

/** 다른 안내의 기록을 유지하면서 실제로 마친 단계를 한 번만 남깁니다. */
export const rememberOnboardingStep = (id: string): void => {
  syncSteps(id);
};
