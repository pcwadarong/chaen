import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';

import { useGalleryLocation } from './use-gallery-location';

/**
 * 주소를 바꾸는 진짜 라우터 안에서 훅을 실행합니다.
 */
const renderLocation = (initialEntry = '/admin/gallery') =>
  renderHook(
    () => ({
      ...useGalleryLocation(),
      navigationType: useNavigationType(),
      search: useLocation().search,
    }),
    {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
      ),
    },
  );

describe('useGalleryLocation', () => {
  it('관을 고르면 새로고침 없이 그 관을 보여줘야 한다', () => {
    const { result } = renderLocation();

    act(() => result.current.go({ hallId: 'photo' }));

    expect(result.current.location.hallId).toBe('photo');
    expect(result.current.search).toBe('?hall=photo');
  });

  it('목록에서 연 작품을 닫으면 보던 목록으로 돌아가야 한다', () => {
    const { result } = renderLocation('/admin/gallery?hall=photo');

    act(() => result.current.openWork('a'));
    expect(result.current.location.workId).toBe('a');
    act(() => result.current.go({ workId: 'b' }, 'replace'));
    expect(result.current.location.workId).toBe('b');
    act(() => result.current.closeWork());

    expect(result.current.location.workId).toBeNull();
    expect(result.current.navigationType).toBe('POP');
    expect(result.current.search).toBe('?hall=photo');
  });

  it('주소로 바로 연 작품을 닫으면 목록으로 바뀌어야 한다', () => {
    const { result } = renderLocation('/admin/gallery?work=a');

    act(() => result.current.closeWork());

    expect(result.current.location.workId).toBeNull();
    expect(result.current.navigationType).toBe('REPLACE');
  });
});
