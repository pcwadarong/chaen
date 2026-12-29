import React, { type ComponentType, useEffect, useState } from 'react';

type LoadState<Props> = { component?: ComponentType<Props>; error?: unknown };

/**
 * 서버에서 그리지 않고, 화면이 뜬 뒤에 파일을 따로 받아 그리는 컴포넌트를 만듭니다.
 * 3D 캔버스처럼 크고 브라우저에서만 도는 화면에 씁니다. 파일을 받지 못하면 오류를 던지므로
 * `SceneErrorBoundary`로 감쌉니다.
 *
 * `React.lazy`는 쓰지 않습니다. 받은 파일이 있어도 Suspense가 대체 화면을 최대 300ms 붙들어 장면이 늦게 시작합니다.
 *
 * @param load 컴포넌트가 든 파일을 불러옵니다.
 * @param Loading 받는 동안 보여줄 화면입니다. 없으면 비워 둡니다.
 * @returns 같은 props를 받는 컴포넌트입니다.
 */
export const clientOnly = <Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  Loading: ComponentType = () => null,
) => {
  let loaded: ComponentType<Props> | undefined;

  const ClientOnly = (props: Props) => {
    const [state, setState] = useState<LoadState<Props>>(() => ({ component: loaded }));

    useEffect(() => {
      if (loaded) {
        setState({ component: loaded });
        return;
      }
      let isMounted = true;
      load().then(
        component => {
          loaded = component;
          if (isMounted) setState({ component });
        },
        (error: unknown) => {
          if (isMounted) setState({ error });
        },
      );

      return () => {
        isMounted = false;
      };
    }, []);

    if (state.error) throw state.error;
    const Component = state.component;

    return Component ? <Component {...props} /> : <Loading />;
  };

  return ClientOnly;
};
