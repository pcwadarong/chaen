'use client';

import React, { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { useSceneMenu } from '@/entities/scene/lib/use-scene-menu';
import {
  pickSceneQuality,
  SCENE_QUALITIES,
  setSceneQualityAuto,
  useSceneQuality,
} from '@/entities/scene/model/scene-quality';
import { MenuGrid, MenuPanelIcon, MenuPanelName } from '@/entities/scene/ui/menu-grid';
import {
  sceneGlassPanelClass,
  sceneGlassThemeClass,
  sceneIconButtonClass,
} from '@/entities/scene/ui/scene-glass';
import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { ChevronRightIcon } from '@/shared/ui/icons/app-icons';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

const KEY_CONTROLS = ['walk', 'run', 'jump', 'look', 'zoom'] as const;
const TOUCH_CONTROLS = ['walk', 'run', 'look', 'zoom'] as const;

type SceneSettingsProps = {
  /** 언어와 테마처럼 장면 밖의 설정입니다. */
  children?: ReactNode;
  /** 스페이스로 뛸 수 있는 장면인지입니다. */
  canJump?: boolean;
  /** 3D를 그리지 못한 화면이면 참입니다. 메뉴와 언어, 테마만 남깁니다. */
  isSceneless?: boolean;
  /** 장면에서 메뉴를 직접 열면 넓은 화면에서도 창 안에 이동 경로를 보여 줍니다. */
  isMenuOpen?: boolean;
  /** 열려 있는 동안에는 걷지 않게, 열고 닫을 때 알립니다. */
  onOpenChange?: (isOpen: boolean) => void;
  /** 캐릭터 꾸미기를 엽니다. 캐릭터가 없는 화면이면 넘기지 않습니다. */
  onCustomize?: () => void;
  /** 소리가 나는 장면에서만 넘깁니다. */
  sound?: { isOn: () => boolean; setOn: (isOn: boolean) => void };
};

/**
 * 3D 화면의 설정입니다. 캐릭터, 조작법, 소리와 화질, 언어와 테마 순서입니다. 좁은 화면에서는 메뉴가 맨 위에 옵니다.
 */
export const SceneSettings = ({
  children,
  canJump = true,
  isSceneless = false,
  isMenuOpen = false,
  onCustomize,
  onOpenChange,
  sound,
}: SceneSettingsProps) => {
  const t = useTranslations('Scene');
  const closet = useTranslations('Closet');
  const nameId = useId();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isOpen = isMenuOpen || isSettingsOpen;
  const [isSoundOn, setIsSoundOn] = useState(() => sound?.isOn() ?? false);

  const change = useCallback(
    (next: boolean) => {
      setIsSettingsOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  const backdrop = useBackdropDismiss(() => change(false));
  useDialogFocusManagement({
    containerRef: panelRef,
    isEnabled: isOpen,
    onEscape: () => change(false),
    restoreFocusRef,
  });

  useEffect(() => {
    // 안내판에서는 배경이 탭을 끝까지 받아 닫힌 뒤의 장면으로 누르기가 전달되지 않습니다.
    if (!isOpen || isMenuOpen) return;

    /** 바깥을 눌러 닫으면 초점을 돌려주지 않습니다. 이어서 누른 스페이스가 설정을 다시 열지 않고 점프가 됩니다. */
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      restoreFocusRef.current = false;
      change(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);

    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [change, isMenuOpen, isOpen]);

  return (
    <div className={rootClass} ref={rootRef}>
      {isMenuOpen && <div aria-hidden="true" className={backdropClass} {...backdrop} />}
      <button
        aria-controls={isOpen ? panelId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-labelledby={nameId}
        className={sceneIconButtonClass}
        onClick={event => {
          // WebKit은 포인터로 누른 버튼에 초점을 주지 않아 창을 열기 전에 복귀 위치를 잡아 둡니다.
          if (!isOpen) event.currentTarget.focus({ preventScroll: true });
          // 키보드로 누르면 `detail`이 0입니다.
          if (isOpen && !isMenuOpen && event.detail > 0) {
            restoreFocusRef.current = false;
            event.currentTarget.blur();
          }
          change(!isOpen);
        }}
        type="button"
      >
        <MenuPanelIcon />
      </button>
      <span className={srOnlyClass} id={nameId}>
        <MenuPanelName showOnDesktop={isMenuOpen} />
      </span>
      {isOpen ? (
        <div
          aria-labelledby={nameId}
          className={cx(sceneGlassThemeClass, sceneGlassPanelClass, panelClass)}
          id={panelId}
          ref={panelRef}
          role="dialog"
          tabIndex={-1}
        >
          <SceneMenuGrid
            showOnDesktop={isMenuOpen}
            isSceneless={isSceneless}
            onSelect={() => change(false)}
          />
          {onCustomize ? (
            <button className={closetClass} onClick={onCustomize} type="button">
              <CharacterIcon />
              {closet('entry')}
              <ChevronRightIcon aria-hidden color="current" size={18} />
            </button>
          ) : null}
          {isSceneless ? null : (
            <>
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
            </>
          )}
          {isSceneless ? null : (
            <div className={sectionClass}>
              {sound ? (
                <SoundSetting
                  isOn={isSoundOn}
                  onChange={isOn => {
                    sound.setOn(isOn);
                    setIsSoundOn(isOn);
                  }}
                />
              ) : null}
              <SceneQualitySettings />
            </div>
          )}
          {children ? (
            <div className={isSceneless ? undefined : sectionClass}>{children}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

/** 창을 열 때만 메뉴 주소와 번역을 준비합니다. */
const SceneMenuGrid = ({
  isSceneless,
  showOnDesktop,
  onSelect,
}: {
  isSceneless: boolean;
  showOnDesktop: boolean;
  onSelect: () => void;
}) => {
  const menu = useSceneMenu(isSceneless);

  return <MenuGrid showOnDesktop={showOnDesktop} items={menu} onSelect={onSelect} />;
};

/** 보이는 동안에만 화질을 구독해 자동 조절이 설정 버튼과 다른 메뉴까지 다시 그리지 않게 합니다. */
const SceneQualitySettings = () => {
  const t = useTranslations('Scene');
  const { isAuto, quality } = useSceneQuality();

  return (
    <>
      <SettingSwitch isOn={isAuto} label={t('autoQuality')} onChange={setSceneQualityAuto} />
      {isAuto ? null : (
        <div className={qualityClass}>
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
      )}
    </>
  );
};

/** 휴대폰은 무음 모드에서 웹의 소리를 막습니다. 켰는데 조용한 까닭을 누르면 알려 줍니다. */
const SoundSetting = ({ isOn, onChange }: Pick<SettingSwitchProps, 'isOn' | 'onChange'>) => {
  const t = useTranslations('Scene');
  const helpId = useId();
  const [isHelpShown, setIsHelpShown] = useState(false);

  return (
    <>
      <SettingSwitch isOn={isOn} label={t('sound')} onChange={onChange}>
        <button
          aria-controls={helpId}
          aria-expanded={isHelpShown}
          aria-label={t('soundHelpLabel')}
          className={helpButtonClass}
          onClick={() => setIsHelpShown(!isHelpShown)}
          type="button"
        >
          <span aria-hidden="true" className={helpMarkClass}>
            !
          </span>
        </button>
      </SettingSwitch>
      <p className={helpClass} hidden={!isHelpShown} id={helpId}>
        {t('soundHelp')}
      </p>
    </>
  );
};

type SettingSwitchProps = {
  /** 이름 바로 옆에 놓는 버튼입니다. */
  children?: ReactNode;
  isOn: boolean;
  label: string;
  onChange: (isOn: boolean) => void;
};

/** 이름과 스위치가 한 줄인 설정입니다. 이름과 빈 곳을 눌러도 바뀝니다. */
const SettingSwitch = ({ children, isOn, label, onChange }: SettingSwitchProps) => {
  const id = useId();

  return (
    <div className={rowClass}>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      {children}
      <button
        aria-checked={isOn}
        className={switchClass}
        id={id}
        onClick={() => onChange(!isOn)}
        role="switch"
        type="button"
      >
        <span aria-hidden="true" className={trackClass} />
      </button>
    </div>
  );
};

/** 캐릭터의 얼굴 모양입니다. 이름은 버튼의 글자가 알립니다. */
const CharacterIcon = () => (
  <svg
    aria-hidden="true"
    fill="none"
    height="22"
    stroke="currentColor"
    strokeLinecap="round"
    strokeWidth="1.85"
    viewBox="0 0 24 24"
    width="22"
  >
    <path d="M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM8.5 10v1m7-1v1m-7 3.5q3.5 4 7 0" />
  </svg>
);

const rootClass = css({ position: 'relative', pointerEvents: 'auto' });

const backdropClass = css({
  position: 'fixed',
  inset: '0',
});

const panelClass = css({
  position: 'absolute',
  top: '[calc(100% + var(--spacing-2))]',
  right: '0',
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

const closetClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  width: 'full',
  minHeight: '12',
  px: '4',
  color: 'primaryContrast',
  backgroundColor: 'primary',
  borderRadius: '2xl',
  fontWeight: 'semibold',
  textAlign: 'start',
  cursor: 'pointer',
  '& > svg': { flexShrink: '0' },
  '& > :last-child': { ml: 'auto' },
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[2px]' },
});

const rowClass = css({ display: 'flex', alignItems: 'center', minHeight: '11' });

const labelClass = css({ py: '2.5', fontWeight: 'semibold', cursor: 'pointer' });

const switchClass = css({
  display: 'flex',
  flex: '1',
  alignItems: 'center',
  justifyContent: 'flex-end',
  minHeight: '11',
  cursor: 'pointer',
  borderRadius: 'lg',
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[2px]' },
});

/** 무음 모드가 있는 손에 드는 기기에서만 보입니다. */
const helpButtonClass = css({
  display: 'none',
  placeItems: 'center',
  width: '11',
  height: '11',
  borderRadius: 'full',
  cursor: 'pointer',
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[-2px]' },
  '@media (pointer: coarse)': { display: 'grid' },
});

const helpMarkClass = css({
  display: 'grid',
  placeItems: 'center',
  width: '5',
  height: '5',
  borderRadius: 'full',
  backgroundColor: 'border',
  fontSize: 'xs',
  fontWeight: 'bold',
});

const helpClass = css({
  mb: '2',
  color: 'muted',
  fontSize: 'sm',
  wordBreak: 'keep-all',
  '@media (pointer: fine)': { display: 'none' },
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

const qualityClass = css({ mt: '1' });

const sectionClass = css({
  mt: '4',
  pt: '2',
  borderTop: '[1px solid var(--colors-border)]',
});

const controlsClass = css({
  mt: '4',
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
