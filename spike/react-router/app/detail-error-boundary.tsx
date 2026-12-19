import type { ComponentType } from 'react';
import { isRouteErrorResponse, useRevalidator, useRouteError } from 'react-router';

/** 운영 화면의 `not-found.tsx`와 `error.tsx`를 React Router의 오류 화면으로 묶습니다. */
export const createDetailErrorBoundary = (
  NotFound: ComponentType,
  ErrorView: ComponentType<{ error: Error; reset: () => void }>,
) => {
  const DetailErrorBoundary = () => {
    const error = useRouteError();
    const { revalidate } = useRevalidator();

    if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;

    return (
      <ErrorView
        error={error instanceof Error ? error : new Error('Unexpected error')}
        reset={() => void revalidate()}
      />
    );
  };

  return DetailErrorBoundary;
};
