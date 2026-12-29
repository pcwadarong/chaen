import { render, screen } from '@testing-library/react';
import React, { Component, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';

import { clientOnly } from '@/shared/lib/react/client-only';

const Scene = ({ name }: { name: string }) => <p>{name} 장면</p>;
const Loading = () => <p>불러오는 중</p>;

class Boundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? <p>대신 보여줄 목록</p> : this.props.children;
  }
}

describe('clientOnly', () => {
  it('서버에서는 파일을 받지 않고 기다리는 화면만 그린다', () => {
    const load = vi.fn(async () => Scene);
    const ClientScene = clientOnly(load, Loading);

    expect(renderToString(<ClientScene name="마을" />)).toBe('<p>불러오는 중</p>');
    expect(load).not.toHaveBeenCalled();
  });

  it('브라우저에서는 파일을 받은 뒤 props를 넘겨 그린다', async () => {
    const ClientScene = clientOnly(async () => Scene, Loading);
    render(<ClientScene name="마을" />);

    expect(screen.getByText('불러오는 중')).toBeTruthy();
    expect(await screen.findByText('마을 장면')).toBeTruthy();
  });

  it('한 번 받은 파일은 다시 열 때 기다리지 않고 바로 그린다', async () => {
    const load = vi.fn(async () => Scene);
    const ClientScene = clientOnly(load, Loading);
    const { unmount } = render(<ClientScene name="마을" />);
    await screen.findByText('마을 장면');
    unmount();

    render(<ClientScene name="연구실" />);

    expect(screen.getByText('연구실 장면')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('파일을 받지 못하면 가까운 오류 경계가 받고, 다시 열면 다시 받는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const load = vi.fn(async () => Scene).mockRejectedValueOnce(new Error('연결 끊김'));
    const ClientScene = clientOnly(load, Loading);
    const { unmount } = render(<ClientScene name="마을" />, { wrapper: Boundary });

    expect(await screen.findByText('대신 보여줄 목록')).toBeTruthy();
    unmount();

    render(<ClientScene name="마을" />, { wrapper: Boundary });
    expect(await screen.findByText('마을 장면')).toBeTruthy();
  });
});
