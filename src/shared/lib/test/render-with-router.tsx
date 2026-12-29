import React, { type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';

/**
 * 링크나 이동 상태를 읽는 컴포넌트를 테스트할 때 하위 트리를 라우터로 감쌉니다.
 * `render`의 `wrapper` 옵션으로 넘깁니다. 어느 주소로 가도 같은 화면을 그립니다.
 */
export const RouterTestWrapper = ({ children }: { children: ReactNode }) => {
  const [router] = React.useState(() => createMemoryRouter([{ element: <Outlet />, path: '*' }]));

  return (
    <ChildrenContext value={children}>
      <RouterProvider router={router} />
    </ChildrenContext>
  );
};

const ChildrenContext = React.createContext<ReactNode>(null);
const Outlet = () => React.use(ChildrenContext);
