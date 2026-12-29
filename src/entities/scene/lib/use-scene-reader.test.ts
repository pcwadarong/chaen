import { act, renderHook } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { useSceneReader } from '@/entities/scene/lib/use-scene-reader';

/** 브라우저의 방문 기록처럼 쌓이고, 뒤로 가면 앞의 주소가 다시 보입니다. */
const visits = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let entries = ['/project?lab=1'];
  /** 바뀐 주소를 화면에 알립니다. */
  const update = (next: string[]) => {
    entries = next;
    listeners.forEach(listener => listener());
  };

  return {
    all: () => entries,
    back: () => update(entries.slice(0, -1)),
    current: () => entries.at(-1) ?? 'left',
    push: (href: string) => update([...entries, href]),
    replace: (href: string) => update([...entries.slice(0, -1), href]),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update,
  };
});
const { back, push, replace } = visits;
vi.mock('react-router', () => ({
  useSearchParams: () => [
    new URLSearchParams(useSyncExternalStore(visits.subscribe, visits.current).split('?')[1]),
  ],
}));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/project',
  useRouter: () => ({ back, push, replace }),
}));

beforeEach(() => {
  window.history.replaceState(null, '');
  visits.update(['/project?lab=1']);
});

it('글을 열면 방의 주소에 읽는 글이 붙고, 뒤로 가면 창만 닫혀야 한다', () => {
  const { result } = renderHook(() => useSceneReader());
  act(() => result.current.open({ kind: 'project', slug: 'snowfight' }));
  expect(visits.current()).toBe('/project?lab=1&read=project%2Fsnowfight');
  expect(result.current.target).toEqual({ kind: 'project', slug: 'snowfight' });
  act(back);
  expect(result.current.target).toBeNull();
  expect(visits.all()).toEqual(['/project?lab=1']);
});

it('글 속의 글을 이어 읽었다면 뒤로는 앞의 글로, 닫기는 한 번에 3D로 돌아가야 한다', () => {
  const { result } = renderHook(() => useSceneReader());
  act(() => result.current.open({ kind: 'articles', slug: 'a' }));
  act(() => result.current.open({ kind: 'articles', slug: 'b' }));
  act(() => result.current.back());
  expect(result.current.target).toEqual({ kind: 'articles', slug: 'a' });
  act(() => result.current.open({ kind: 'articles', slug: 'b' }));
  act(() => result.current.open({ kind: 'articles', slug: 'a' }));
  act(() => result.current.close());
  expect(result.current.target).toBeNull();
  expect(visits.all()).toEqual(['/project?lab=1']);
  // 닫은 뒤에도 다시 열 수 있어야 합니다.
  act(() => result.current.open({ kind: 'articles', slug: 'a' }));
  expect(result.current.target).toEqual({ kind: 'articles', slug: 'a' });
});

it('읽다가 새로 고친 뒤 다른 글로 이어 가도, 뒤로 가면 앞의 글이 보여야 한다', () => {
  const first = renderHook(() => useSceneReader());
  act(() => first.result.current.open({ kind: 'articles', slug: 'a' }));
  first.unmount();
  const { result } = renderHook(() => useSceneReader());
  act(() => result.current.open({ kind: 'articles', slug: 'b' }));
  act(() => result.current.back());
  expect(result.current.target).toEqual({ kind: 'articles', slug: 'a' });
  act(() => result.current.close());
  expect(visits.all()).toEqual(['/project?lab=1']);
});

it.each(['close', 'back'] as const)(
  '글 주소로 바로 들어왔다면 %s를 눌러도 사이트를 떠나지 않고 방이 보여야 한다',
  leave => {
    visits.update(['/project?lab=1&read=articles%2Fa']);
    const { result } = renderHook(() => useSceneReader());
    act(() => result.current.open({ kind: 'articles', slug: 'b' }));
    expect(visits.all()).toHaveLength(1);
    act(() => result.current[leave]());
    expect(result.current.target).toBeNull();
    expect(visits.all()).toEqual(['/project?lab=1']);
  },
);

it('이력서가 없는 방이면 이력서 주소로 들어와도 창을 열지 않아야 한다', () => {
  visits.update(['/project?lab=1&read=resume']);
  expect(renderHook(() => useSceneReader()).result.current.target).toBeNull();
  expect(renderHook(() => useSceneReader({ hasResume: true })).result.current.target).toEqual({
    kind: 'resume',
  });
});
