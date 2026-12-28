'use client';

import React, { Component, type ReactNode } from 'react';

type SceneErrorBoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
  /** 대신 보여줄 것으로 바꾼 뒤 한 번 부릅니다. */
  onError?: () => void;
};

/**
 * 모델이나 텍스처를 받지 못하면 3D 대신 보여줄 것으로 바꿉니다.
 * 이 경계가 없으면 파일 하나 때문에 페이지 전체가 오류 화면이 됩니다.
 */
export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    return this.state.hasError ? <>{this.props.fallback}</> : this.props.children;
  }
}
