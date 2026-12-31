/* @vitest-environment node */

import {
  hasOnboardingStep,
  rememberOnboardingStep,
} from '@/widgets/village/model/village-onboarding';

const key = 'chaen.onboarding.v1';
const legacy = 'chaen.village.guide.v1';
const rabbit = 'village.rabbit';

/** 테스트마다 다른 저장소를 연결해 다른 탭에서 바뀐 값과 저장 차단을 재현합니다. */
const setup = () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (name: string) => data.get(name) ?? null,
    setItem: (name: string, value: string) => data.set(name, value),
    removeItem: (name: string) => data.delete(name),
  };
  vi.stubGlobal('window', { localStorage: storage });
  return storage;
};

it('다른 탭에서 안내를 추가한 뒤 같은 단계를 여러 번 마쳐도 최신 목록에 한 번만 남아야 한다', () => {
  const storage = setup();
  expect(hasOnboardingStep(rabbit)).toBe(false);
  storage.setItem(key, '["office","office"]');
  rememberOnboardingStep(rabbit);
  rememberOnboardingStep(rabbit);
  expect(storage.getItem(key)).toBe('["office","village.rabbit"]');
  expect(hasOnboardingStep('office')).toBe(true);
});

it('목록을 지우거나 빈 배열로 바꾸면 같은 탭에서도 안내를 다시 볼 수 있어야 한다', () => {
  const storage = setup();
  rememberOnboardingStep(rabbit);
  storage.removeItem(key);
  expect(hasOnboardingStep(rabbit)).toBe(false);
  rememberOnboardingStep(rabbit);
  storage.setItem(key, '[]');
  expect(hasOnboardingStep(rabbit)).toBe(false);
});

it('예전 첫 인사 기록만 있으면 첫 조회 때 새 목록으로 옮기고 초기화한 뒤에는 되살리지 않아야 한다', () => {
  const storage = setup();
  storage.setItem(legacy, '1');
  expect(hasOnboardingStep(rabbit)).toBe(true);
  expect(storage.getItem(key)).toBe('["village.rabbit"]');
  expect(storage.getItem(legacy)).toBeNull();
  storage.removeItem(key);
  expect(hasOnboardingStep(rabbit)).toBe(false);
});

it('새 목록이 비어 있으면 예전 기록이 있어도 새 목록을 우선해야 한다', () => {
  const storage = setup();
  storage.setItem(legacy, '1');
  storage.setItem(key, '[]');
  expect(hasOnboardingStep(rabbit)).toBe(false);
  storage.removeItem(key);
  expect(hasOnboardingStep(rabbit)).toBe(false);
});

it.each(['{', '"village.rabbit"', 'null'])(
  '잘못된 값 %s도 다음 안내를 마치면 배열로 복구해야 한다',
  raw => {
    const storage = setup();
    storage.setItem(key, raw);
    expect(hasOnboardingStep(rabbit)).toBe(false);
    rememberOnboardingStep(rabbit);
    expect(storage.getItem(key)).toBe('["village.rabbit"]');
  },
);

it('저장소 접근이 차단돼도 현재 탭에서 마친 안내는 기억해야 한다', () => {
  vi.stubGlobal('window', {
    get localStorage() {
      throw new Error('blocked');
    },
  });
  expect(hasOnboardingStep('blocked')).toBe(false);
  rememberOnboardingStep('blocked');
  expect(hasOnboardingStep('blocked')).toBe(true);
});

it('쓰기만 막히면 예전 기록을 보존하고 현재 탭에서 마친 안내도 기억해야 한다', () => {
  const storage = setup();
  storage.setItem(legacy, '1');
  vi.spyOn(storage, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  expect(hasOnboardingStep(rabbit)).toBe(true);
  rememberOnboardingStep('office');
  expect(storage.getItem(legacy)).toBe('1');
  expect(hasOnboardingStep('office')).toBe(true);
});

it('저장소가 다시 열리면 빈 목록이 차단 중에 기억한 단계보다 우선해야 한다', () => {
  const storage = setup();
  storage.setItem(key, '[]');
  expect(hasOnboardingStep(rabbit)).toBe(false);
  const get = vi.spyOn(storage, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  rememberOnboardingStep(rabbit);
  expect(hasOnboardingStep(rabbit)).toBe(true);
  get.mockRestore();
  storage.setItem(key, '[]');
  expect(hasOnboardingStep(rabbit)).toBe(false);
});
