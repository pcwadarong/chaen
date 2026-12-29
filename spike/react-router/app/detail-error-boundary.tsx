import type { ComponentType } from 'react';
import { isRouteErrorResponse, useRevalidator, useRouteError } from 'react-router';

/** 없는 글과 불러오기 오류를 한 화면에서 안내합니다. */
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
