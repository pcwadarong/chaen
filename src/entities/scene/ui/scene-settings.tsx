'use client';

import { useTranslations } from 'next-intl';
import React, { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import {
  pickSceneQuality,
  SCENE_QUALITIES,
  setSceneQualityAuto,
  useSceneQuality,
} from '@/entities/scene/model/scene-quality';
import {
  sceneGlassPanelClass,
  sceneGlassThemeClass,
  sceneIconButtonClass,
} from '@/entities/scene/ui/scene-glass';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { SlidersIcon } from '@/shared/ui/icons/app-icons';
import { Segmented } from '@/shared/ui/segmented/segmented';

const KEY_CONTROLS = ['walk', 'run', 'jump', 'look', 'zoom'] as const;
const TOUCH_CONTROLS = ['walk', 'run', 'look', 'zoom'] as const;

type SceneSettingsProps = {
  /** 언어와 테마처럼 장면 밖의 설정입니다. */
  children?: ReactNode;
  /** 스페이스로 뛸 수 있는 장면인지입니다. */
  canJump?: boolean;
  /** 열려 있는 동안에는 걷지 않게, 열고 닫을 때 알립니다. */
  onOpenChange?: (isOpen: boolean) => void;
  /** 소리가 나는 장면에서만 넘깁니다. */
  sound?: { isOn: () => boolean; setOn: (isOn: boolean) => void };
};

/**
 * 3D 화면의 설정입니다. 소리와 화질, 언어와 테마, 조작법을 한곳에 모읍니다.
 */
export const SceneSettings = ({
  children,
  canJump = true,
  onOpenChange,
  sound,
}: SceneSettingsProps) => {
  const t = useTranslations('Scene');
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isSoundOn, setIsSoundOn] = useState(() => sound?.isOn() ?? false);
  const { isAuto, quality } = useSceneQuality();

  const change = useCallback(
    (next: boolean) => {
      setIsOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useDialogFocusManagement({
    containerRef: panelRef,
    isEnabled: isOpen,
    onEscape: () => change(false),
    restoreFocusRef,
  });

  useEffect(() => {
    if (!isOpen) return;

    /** 바깥을 눌러 닫으면 초점을 돌려주지 않습니다. 이어서 누른 스페이스가 설정을 다시 열지 않고 점프가 됩니다. */
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      restoreFocusRef.current = false;
      change(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);

    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [change, isOpen]);

  return (
    <div className={rootClass} ref={rootRef}>
      <button
        aria-controls={isOpen ? panelId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={t('settings')}
        className={sceneIconButtonClass}
        onClick={event => {
          // 키보드로 누르면 `detail`이 0입니다.
          if (isOpen && event.detail > 0) {
            restoreFocusRef.current = false;
            event.currentTarget.blur();
          }
          change(!isOpen);
        }}
        type="button"
      >
        <SlidersIcon aria-hidden="true" color="current" size={24} />
      </button>
      {isOpen ? (
        <div
          aria-label={t('settings')}
          className={cx(sceneGlassThemeClass, sceneGlassPanelClass, panelClass)}
          id={panelId}
          ref={panelRef}
          role="dialog"
          tabIndex={-1}
        >
          {sound ? (
            <SettingSwitch
              isOn={isSoundOn}
              label={t('sound')}
              onChange={isOn => {
                sound.setOn(isOn);
                setIsSoundOn(isOn);
              }}
            />
          ) : null}
          <SettingSwitch isOn={isAuto} label={t('autoQuality')} onChange={setSceneQualityAuto} />
          <div className={qualityClass} data-auto={isAuto}>
            <Segmented
              isFull
              label={t('quality')}
              onChange={pickSceneQuality}
              options={[...SCENE_QUALITIES]
                .reverse()
                .map(value => ({ label: t(`qualities.${value}`), value }))}
              value={quality}
            />
          </div>
          {children ? <div className={extraClass}>{children}</div> : null}
          <dl aria-label={t('controls')} className={cx(controlsClass, keyControlsClass)}>
            {KEY_CONTROLS.filter(id => canJump || id !== 'jump').map(id => (
              <div className={controlClass} key={id}>
                <dt>{t(`actions.${id}`)}</dt>
                <dd className={keyClass}>{t(`keys.${id}`)}</dd>
              </div>
            ))}
          </dl>
          <dl aria-label={t('controls')} className={cx(controlsClass, touchControlsClass)}>
            {TOUCH_CONTROLS.map(id => (
              <div className={controlClass} key={id}>
                <dt>{t(`actions.${id}`)}</dt>
                <dd className={keyClass}>{t(`touches.${id}`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
};

type SettingSwitchProps = { isOn: boolean; label: string; onChange: (isOn: boolean) => void };

/** 이름과 스위치가 한 줄인 설정입니다. 줄 어디를 눌러도 바뀝니다. */
const SettingSwitch = ({ isOn, label, onChange }: SettingSwitchProps) => (
  <button
    aria-checked={isOn}
    className={switchClass}
    onClick={() => onChange(!isOn)}
    role="switch"
    type="button"
  >
    {label}
    <span aria-hidden="true" className={trackClass} />
  </button>
);

const rootClass = css({ position: 'relative', pointerEvents: 'auto' });

const panelClass = css({
  position: 'absolute',
  top: '[calc(100% + var(--spacing-2))]',
  right: { base: '-11', md: '-12' },
  '[data-scene-exit] &': { right: '0' },
  width: '[min(20rem, calc(100vw - var(--spacing-4)))]',
  maxHeight: '[calc(100dvh - var(--global-nav-height, 4.5rem) - var(--spacing-4))]',
  overflowY: 'auto',
  px: '5',
  py: '4',
  // 유리는 늘 밝아서, 어두운 테마에서도 고르지 않은 것의 글자를 어둡게 둡니다.
  '&& [aria-pressed="false"]': { color: 'zinc.600' },
  opacity: '1',
  scale: '[1]',
  transformOrigin: 'top right',
  transition: '[opacity 160ms ease-out, scale 200ms cubic-bezier(0.23, 1, 0.32, 1)]',
  '@starting-style': { opacity: '0', scale: '[0.96]' },
  _focusVisible: { outline: '[2px solid white]' },
  _motionReduce: { transition: '[none]' },
});

const switchClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: 'full',
  minHeight: '11',
  fontWeight: 'semibold',
  textAlign: 'start',
  cursor: 'pointer',
  borderRadius: 'lg',
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[2px]' },
});

const trackClass = css({
  position: 'relative',
  flexShrink: '0',
  width: '12',
  height: '7',
  borderRadius: 'full',
  backgroundColor: '[rgb(39 39 42 / 0.32)]',
  transition: '[background-color 180ms ease-out]',
  '[aria-checked="true"] &': {
    backgroundColor: 'blue.500',
    _after: { translate: '[1.25rem 0]' },
  },
  _after: {
    content: '""',
    position: 'absolute',
    top: '[0.1875rem]',
    left: '[0.1875rem]',
    width: '[1.375rem]',
    height: '[1.375rem]',
    borderRadius: 'full',
    backgroundColor: 'white',
    boxShadow: 'sm',
    transition: '[translate 180ms cubic-bezier(0.23, 1, 0.32, 1)]',
  },
  _motionReduce: { transition: '[none]', _after: { transition: '[none]' } },
});

/* 자동일 때는 지금 단계를 알려만 줍니다. 눌러서 고르면 자동이 꺼집니다. */
const qualityClass = css({
  mt: '1',
  transition: '[opacity 160ms ease-out]',
  '&[data-auto="true"]:not(:focus-within, :hover)': { opacity: '0.62' },
});

const extraClass = css({
  mt: '4',
  pt: '4',
  borderTop: '[1px solid var(--colors-border)]',
});

const controlsClass = css({
  mt: '4',
  pt: '4',
  borderTop: '[1px solid var(--colors-border)]',
  gap: '2.5',
  fontSize: 'sm',
});

const keyControlsClass = css({
  display: 'grid',
  '@media (pointer: coarse)': { display: 'none' },
});

const touchControlsClass = css({
  display: 'none',
  '@media (pointer: coarse)': { display: 'grid' },
});

const controlClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
});

const keyClass = css({
  px: '2.5',
  py: '0.5',
  borderRadius: 'full',
  backgroundColor: 'surfaceMuted',
  fontWeight: 'medium',
});
