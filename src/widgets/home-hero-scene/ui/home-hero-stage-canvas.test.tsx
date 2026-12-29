/* @vitest-environment jsdom */

import { render, screen } from '@testing-library/react';
import React from 'react';

import { HomeHeroStageCanvas } from '@/widgets/home-hero-scene/ui/home-hero-stage-canvas';

import '@testing-library/jest-dom/vitest';

const homeHeroStageCanvasMockState = vi.hoisted(() => ({
  createdCanvasElement: null as HTMLCanvasElement | null,
  interactionControllerProps: null as null | {
    onBrowseProjects?: () => void;
    showOutlineEffect?: boolean;
  },
  orbitControlsProps: null as null | Record<string, unknown>,
  sceneViewportMode: 'wide' as 'stacked' | 'wide',
  viewportWidth: 1280,
  timelineState: {
    isCloseupCostumeHidden: false,
    isMonitorOverlayVisible: false,
    monitorOverlayOpacity: 0,
    isScrollDriven: false,
    isSequenceActive: false,
    isInteractionEnabled: true,
  },
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('@react-three/fiber', () => ({
  Canvas: ({
    children,
    dpr,
    shadows,
    onCreated,
  }: {
    children: React.ReactNode;
    dpr?: unknown;
    shadows?: boolean;
    onCreated?: (state: {
      gl: {
        domElement: HTMLCanvasElement;
        setClearColor: ReturnType<typeof vi.fn>;
      };
    }) => void;
  }) => {
    const hasCreatedRef = React.useRef(false);

    React.useEffect(() => {
      if (hasCreatedRef.current) return;

      hasCreatedRef.current = true;
      const domElement = document.createElement('canvas');
      const gl = {
        domElement,
        setClearColor: vi.fn(),
      };

      homeHeroStageCanvasMockState.createdCanvasElement = domElement;
      onCreated?.({ gl });
    }, [onCreated]);

    return (
      <div
        data-dpr={JSON.stringify(dpr)}
        data-shadows={String(Boolean(shadows))}
        data-testid="home-hero-stage-canvas"
      >
        {children}
      </div>
    );
  },
  // SceneTimingProbe가 첫 프레임을 기록하는 데 쓴다. jsdom에는 렌더 루프가 없으므로 no-op.
  useFrame: () => undefined,
}));

vi.mock('@react-three/drei', () => ({
  OrbitControls: (props: Record<string, unknown>) => {
    homeHeroStageCanvasMockState.orbitControlsProps = props;

    return <div data-testid="orbit-controls" />;
  },
  Preload: () => <div data-testid="preload-all" />,
}));

vi.mock('@/shared/lib/three/use-render-when-visible', () => ({
  useCanvasVisibilityFrameloop: () => 'always',
}));

vi.mock('@/widgets/home-hero-scene/ui/home-hero-character', () => ({
  HomeHeroCharacter: ({ instance }: { instance: 'contact' | 'main' }) => (
    <div data-testid={`character-${instance}`} />
  ),
}));

vi.mock('@/entities/scene/ui/scene-prop', () => ({
  SceneProp: ({
    frameScreenImageSrc,
    path,
  }: {
    frameScreenImageSrc?: string | null;
    path: string;
    position: [number, number, number];
  }) => (
    <div
      data-frame-screen-src={frameScreenImageSrc ?? ''}
      data-path={path}
      data-testid={`prop-${path}`}
    />
  ),
}));

vi.mock('@/widgets/home-hero-scene/model/use-breakpoint', () => ({
  useBreakpoint: () => ({
    currentBP: 4,
    sceneViewportMode: homeHeroStageCanvasMockState.sceneViewportMode,
    viewportHeight: 800,
    viewportWidth: homeHeroStageCanvasMockState.viewportWidth,
  }),
}));

vi.mock('@/widgets/home-hero-scene/model/use-home-hero-scene-transition', () => ({
  useHomeHeroSceneTransition: () => homeHeroStageCanvasMockState.timelineState,
}));

vi.mock('@/features/monitor-overlay/model/use-monitor-overlay-texture', () => ({
  useMonitorOverlayTexture: () => null,
}));

vi.mock('@/widgets/home-hero-scene/model/use-home-hero-scene-scroll-lock', () => ({
  useHomeHeroSceneScrollLock: vi.fn(),
}));

vi.mock('@/features/interaction/ui/scene-interaction-controller', () => ({
  SceneInteractionController: (props: Record<string, unknown>) => {
    homeHeroStageCanvasMockState.interactionControllerProps = props;

    return <div data-testid="scene-interaction-controller" />;
  },
}));

describe('HomeHeroStageCanvas', () => {
  const createStageCanvasProps = (
    overrides?: Partial<{
      interaction: {
        interactionDisabledProgressThreshold?: number;
        onBrowseProjects?: () => void;
        onOpenImageViewer?: () => void;
      };
      content: {
        selectedFrameImageSrc?: string | null;
      };
    }>,
  ) => ({
    content: overrides?.content,
    interaction: overrides?.interaction,
    sceneRefs: {
      blackoutOverlayRef: { current: null },
      triggerRef: { current: null },
      webUiRef: { current: null },
    },
  });

  beforeEach(() => {
    homeHeroStageCanvasMockState.createdCanvasElement = null;
    homeHeroStageCanvasMockState.interactionControllerProps = null;
    homeHeroStageCanvasMockState.orbitControlsProps = null;
    homeHeroStageCanvasMockState.sceneViewportMode = 'wide';
    homeHeroStageCanvasMockState.viewportWidth = 1280;
    homeHeroStageCanvasMockState.timelineState = {
      isCloseupCostumeHidden: false,
      isMonitorOverlayVisible: false,
      monitorOverlayOpacity: 0,
      isScrollDriven: false,
      isSequenceActive: false,
      isInteractionEnabled: true,
    };
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1280,
      writable: true,
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('홈 전용 stage 내부에 main 캐릭터와 소품을 배치하고 orbit controls를 렌더링한다', () => {
    render(<HomeHeroStageCanvas {...createStageCanvasProps()} />);

    expect(screen.getByTestId('home-hero-stage-canvas')).toBeTruthy();
    expect(screen.getByTestId('orbit-controls')).toBeTruthy();
    expect(screen.getByTestId('scene-interaction-controller')).toBeTruthy();
    expect(screen.getByTestId('character-main')).toBeTruthy();
    expect(screen.queryByTestId('character-contact')).toBeNull();
    expect(screen.getByTestId('prop-/models/sofa.v4.glb')).toBeTruthy();
    expect(screen.getByTestId('prop-/models/bass.v4.glb')).toBeTruthy();
    expect(screen.getByTestId('prop-/models/table.v4.glb')).toBeTruthy();
  });

  it('선택된 frame 이미지 src가 table prop까지 전달되어야 한다', () => {
    render(
      <HomeHeroStageCanvas
        {...createStageCanvasProps({
          content: {
            selectedFrameImageSrc: 'https://example.com/frame.jpg',
          },
        })}
      />,
    );

    expect(screen.getByTestId('prop-/models/table.v4.glb')).toHaveAttribute(
      'data-frame-screen-src',
      'https://example.com/frame.jpg',
    );
  });
});
