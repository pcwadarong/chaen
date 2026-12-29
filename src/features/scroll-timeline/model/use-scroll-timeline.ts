'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import type { ScrollTrigger as ScrollTriggerPlugin } from 'gsap/ScrollTrigger';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { PerspectiveCamera } from 'three';

import { getDisabledScrollTimelineSnapshot } from '@/features/scroll-timeline/model/disabled-scroll-timeline-snapshot';
import {
  getScrollTimelineSnapshot,
  getScrollTimelineUi,
  type ScrollTimelineSnapshot,
  type Vector3Tuple,
} from '@/features/scroll-timeline/model/scroll-timeline-snapshot';
import { createScrollTriggerLifecycle } from '@/features/scroll-timeline/model/scroll-trigger-lifecycle';
import { viewportMediaQuery } from '@/shared/config/responsive';

type UseScrollTimelineParams = {
  readonly blackoutOverlayRef: RefObject<HTMLDivElement | null>;
  readonly enabled: boolean;
  readonly initialPosition: Vector3Tuple;
  readonly interactionDisabledProgressThreshold: number;
  readonly onScrollStateChange?: (isScrolling: boolean) => void;
  readonly triggerRef: RefObject<HTMLElement | null>;
  readonly webUiContentRef?: RefObject<HTMLDivElement | null>;
  readonly webUiRef: RefObject<HTMLDivElement | null>;
};

const DESKTOP_FRAME_MEDIA_QUERY = viewportMediaQuery.desktopUp;
const DESKTOP_SCROLL_SCRUB_DURATION = 0.2;
const WEB_UI_INTERACTIVE_THRESHOLD = 0.96;
const scrollTriggerLifecycle = createScrollTriggerLifecycle();

/**
 * web UI가 실제로 상호작용 가능한 상태인지 계산합니다.
 */
const isWebUiInteractive = (
  snapshot: Pick<ScrollTimelineSnapshot, 'isMonitorOverlayVisible' | 'webUiOpacity'>,
) => snapshot.isMonitorOverlayVisible && snapshot.webUiOpacity >= WEB_UI_INTERACTIVE_THRESHOLD;

/**
 * 스크롤 타임라인 snapshot을 기준으로 실제 카메라 위치와 방향을 동기화합니다.
 */
const syncCameraSnapshot = (
  camera: PerspectiveCamera,
  snapshot: Pick<ScrollTimelineSnapshot, 'cameraPosition' | 'lookAt'>,
) => {
  camera.position.set(...snapshot.cameraPosition);
  camera.lookAt(...snapshot.lookAt);
  camera.updateMatrixWorld();
};

/**
 * blackout overlay와 최종 web UI의 opacity 및 상호작용 상태를 동기화합니다.
 */
const syncOverlayState = (
  blackoutOverlayElement: HTMLDivElement | null,
  webUiElement: HTMLDivElement | null,
  snapshot: Pick<
    ScrollTimelineSnapshot,
    'blackoutOpacity' | 'isMonitorOverlayVisible' | 'webUiOpacity'
  >,
) => {
  if (blackoutOverlayElement) {
    blackoutOverlayElement.style.opacity = snapshot.blackoutOpacity.toFixed(3);
  }

  if (!webUiElement) return;

  webUiElement.style.opacity = snapshot.webUiOpacity.toFixed(3);
  const interactive = isWebUiInteractive(snapshot);

  // 카메라만 움직이는 동안 같은 접근성 속성을 계속 쓰지 않습니다.
  if (webUiElement.getAttribute('aria-hidden') === String(!interactive)) return;
  webUiElement.style.pointerEvents = interactive ? 'auto' : 'none';
  webUiElement.setAttribute('aria-hidden', interactive ? 'false' : 'true');
  webUiElement.toggleAttribute('inert', !interactive);
};

/**
 * 홈 히어로 데스크탑 씬에 ScrollTrigger 기반 카메라 타임라인을 연결합니다.
 */
export const useScrollTimeline = ({
  blackoutOverlayRef,
  enabled,
  initialPosition,
  interactionDisabledProgressThreshold,
  onScrollStateChange,
  triggerRef,
  webUiContentRef,
  webUiRef,
}: UseScrollTimelineParams) => {
  const camera = useThree(state => state.camera);
  const [initial] = useState(() => getScrollTimelineSnapshot({ initialPosition, progress: 0 }));
  const snapshotRef = useRef(initial);
  const [ui, setUi] = useState(() =>
    getScrollTimelineUi(initial, interactionDisabledProgressThreshold),
  );
  const uiStateRef = useRef(ui);

  useEffect(() => {
    const perspectiveCamera = camera as PerspectiveCamera;
    const blackoutOverlayElement = blackoutOverlayRef.current;
    const webUiElement = webUiRef.current;
    const getViewportHeight = (scroller?: HTMLElement) =>
      scroller?.clientHeight ?? window.innerHeight;
    const getWebUiHeight = () => webUiContentRef?.current?.clientHeight ?? 0;
    /** 장면에는 모든 프레임을 반영하고, UI 경계를 넘었을 때만 React에 알립니다. */
    const applySnapshot = (nextSnapshot: ScrollTimelineSnapshot) => {
      snapshotRef.current = nextSnapshot;
      syncOverlayState(blackoutOverlayElement, webUiElement, nextSnapshot);

      const previous = uiStateRef.current;
      const next = getScrollTimelineUi(
        nextSnapshot,
        interactionDisabledProgressThreshold,
        previous,
      );
      if (next === previous) return;
      uiStateRef.current = next;
      setUi(next);
      if (previous.isSequenceActive !== next.isSequenceActive) {
        onScrollStateChange?.(next.isSequenceActive);
      }
    };

    if (!enabled || !triggerRef.current) {
      const initialSnapshot = getDisabledScrollTimelineSnapshot({
        initialPosition,
      });

      applySnapshot(initialSnapshot);

      return;
    }

    let isDisposed = false;
    let scrollTriggerInstance: { kill: () => void } | null = null;
    let scrollTriggerPlugin: typeof ScrollTriggerPlugin | null = null;
    const desktopMediaQuery = window.matchMedia(DESKTOP_FRAME_MEDIA_QUERY);
    const frameScroller = document.querySelector<HTMLElement>('[data-app-scroll-viewport="true"]');
    const scroller = desktopMediaQuery.matches && frameScroller ? frameScroller : undefined;
    const initialSnapshot = getScrollTimelineSnapshot({
      initialPosition,
      progress: 0,
      viewportHeight: getViewportHeight(scroller),
      webUiHeight: getWebUiHeight(),
    });

    applySnapshot(initialSnapshot);
    syncCameraSnapshot(perspectiveCamera, initialSnapshot);

    const initializeScrollTrigger = async () => {
      const { ScrollTrigger } = await import('gsap/ScrollTrigger');

      if (isDisposed) return;

      gsap.registerPlugin(ScrollTrigger);
      await scrollTriggerLifecycle.activate(ScrollTrigger);

      // 켜는 한 프레임 사이에 홈을 떠났으면 인스턴스 없이 켜진 채 남지 않게 다시 끈다
      if (isDisposed) {
        scrollTriggerLifecycle.release(ScrollTrigger);
        return;
      }

      scrollTriggerPlugin = ScrollTrigger;
      scrollTriggerInstance = ScrollTrigger.create({
        end: () => {
          const el = triggerRef.current;

          if (!el) return '+=0';

          const navH =
            parseFloat(getComputedStyle(el).getPropertyValue('--global-nav-height')) || 0;
          const vpH = scroller?.clientHeight ?? window.innerHeight;

          // stickyWrapper height = vpH, sectionClass height = 4*vpH - 3*navH
          // clip 시작 = section.height - stickyWrapper.height = 3*(vpH - navH)
          return `+=${3 * (vpH - navH)}px`;
        },
        invalidateOnRefresh: true,
        scrub: DESKTOP_SCROLL_SCRUB_DURATION,
        scroller,
        start: 'top top',
        trigger: triggerRef.current,
        onLeave: () => {
          onScrollStateChange?.(false);
        },
        onLeaveBack: () => {
          onScrollStateChange?.(false);
        },
        onRefresh: self => {
          const nextSnapshot = getScrollTimelineSnapshot({
            initialPosition,
            progress: self.progress,
            viewportHeight: getViewportHeight(scroller),
            webUiHeight: getWebUiHeight(),
          });

          applySnapshot(nextSnapshot);

          if (!nextSnapshot.isScrollDriven) {
            syncCameraSnapshot(perspectiveCamera, nextSnapshot);
          }
        },
        onUpdate: self => {
          applySnapshot(
            getScrollTimelineSnapshot({
              initialPosition,
              progress: self.progress,
              viewportHeight: getViewportHeight(scroller),
              webUiHeight: getWebUiHeight(),
            }),
          );
        },
      });
    };

    initializeScrollTrigger();

    return () => {
      isDisposed = true;
      scrollTriggerInstance?.kill();
      if (scrollTriggerPlugin) scrollTriggerLifecycle.release(scrollTriggerPlugin);
      const resetSnapshot = getScrollTimelineSnapshot({
        initialPosition,
        progress: 0,
      });

      applySnapshot({
        ...resetSnapshot,
        isScrollDriven: false,
        isSequenceActive: false,
      });
    };
  }, [
    blackoutOverlayRef,
    camera,
    enabled,
    initialPosition,
    interactionDisabledProgressThreshold,
    onScrollStateChange,
    triggerRef,
    webUiRef,
    webUiContentRef,
  ]);

  useFrame(() => {
    if (!enabled || !snapshotRef.current.isScrollDriven) return;

    syncCameraSnapshot(camera as PerspectiveCamera, snapshotRef.current);
  });

  return ui;
};
