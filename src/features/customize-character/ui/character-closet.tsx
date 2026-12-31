'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import {
  closetAssets,
  eyeColors,
  hairAssets,
  hairColors,
  isOnePiece,
  type Look,
  parts,
  randomLook,
  skinColors,
  type Slot,
} from '@/entities/character/model/closet';
import type { Portrait } from '@/entities/scene/model/portrait';
import { SceneNavigation } from '@/entities/scene/ui/scene-bar';
import {
  sceneGlassPanelClass,
  sceneGlassThemeClass,
  sceneIconButtonClass,
} from '@/entities/scene/ui/scene-glass';
import { useCloset } from '@/features/customize-character/model/use-closet';
import { CharacterPreview } from '@/features/customize-character/ui/character-preview';
import { ClosetIcon } from '@/features/customize-character/ui/closet-icon';
import { useRouter } from '@/i18n/navigation';

const groups = {
  hair: ['hair'],
  face: ['eyes', 'brows', 'mouth', 'skin'],
  outfit: ['top', 'bottom', 'shoe'],
  accessories: ['head', 'glasses'],
} as const;
const categories = Object.keys(groups) as (keyof typeof groups)[];
type ClosetSlot = Slot | 'skin';
const palettes = { hairColor: hairColors, eyeColor: eyeColors, skinColor: skinColors };
const closedEyes: readonly Look['eyes'][] = ['E08', 'E09', 'E10', 'E11', 'E12'];

/** 파츠 선택과 화면 확대는 분리해서 옷을 갈아입을 때만 전신으로 돌아갑니다. */
export const CharacterCloset = ({
  portrait,
  onClose,
  standalone,
}: {
  portrait: Portrait;
  onClose: () => void;
  standalone: boolean;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  const t = useTranslations('Closet');
  const { look, dirty, ready, save, saveFailed, change, step, canUndo, canRedo } = useCloset();
  /** 직접 들어온 주소는 마을로 교체하고, 장면에서 연 편집기는 원래 카메라로 복귀합니다. */
  const close = () => {
    if (standalone) router.replace('/');
    else onClose();
  };
  /** 저장하지 않은 조합을 잃을 때만 뒤로 가기와 Escape에 같은 확인창을 띄웁니다. */
  const leave = () => {
    if (dirty) confirmRef.current?.showModal();
    else close();
  };
  const [shown, setShown] = useState<Look | null>(null);
  const [pending, setPending] = useState<Look | null>(null);
  const [slot, setSlot] = useState<ClosetSlot>('hair');
  const [zoom, setZoom] = useState(false);
  const category = categories.find(key => (groups[key] as readonly ClosetSlot[]).includes(slot))!;
  const sub = groups[category];
  const covered = isOnePiece(look.top);
  // 하의를 보다가 실행 취소나 랜덤으로 원피스를 입었을 때도 상의 목록을 보여 준다.
  const visibleSlot = slot === 'bottom' && covered ? 'top' : slot;
  // 눈동자가 없는 표정에선 팔레트만 숨기고 이전 색은 유지합니다.
  const colorSlot =
    visibleSlot === 'skin'
      ? 'skinColor'
      : visibleSlot === 'hair'
        ? 'hairColor'
        : visibleSlot === 'eyes' && !closedEyes.includes(look.eyes)
          ? 'eyeColor'
          : null;
  return (
    <dialog
      ref={ref}
      aria-label={t('title')}
      onCancel={event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        leave();
      }}
      className={cx(sceneGlassThemeClass, page)}
      data-app-immersive=""
      data-scene-exit=""
      data-hide-app-frame-footer="true"
    >
      <SceneNavigation back={{ label: t('back'), onBack: leave }}>
        <button
          type="button"
          className={sceneIconButtonClass}
          disabled={!canUndo}
          onClick={() => step(-1)}
          aria-label={t('undo')}
          title={t('undo')}
        >
          <ClosetIcon name="undo" />
        </button>
        <button
          type="button"
          className={sceneIconButtonClass}
          disabled={!canRedo}
          onClick={() => step(1)}
          aria-label={t('redo')}
          title={t('redo')}
        >
          <ClosetIcon name="redo" />
        </button>
        <button
          type="button"
          className={sceneIconButtonClass}
          disabled={!ready}
          onClick={() => {
            change(randomLook());
            setZoom(category === 'face');
          }}
          aria-label={t('random')}
          title={t('random')}
        >
          <ClosetIcon name="random" />
        </button>
        <button
          type="button"
          className={saveButton}
          disabled={!ready || look !== shown}
          onClick={() => {
            if (save()) close();
          }}
        >
          {t('save')}
        </button>
      </SceneNavigation>
      <section className={cx(studio, !portrait.live && blur)} aria-label={t('preview')}>
        {ready && (
          <CharacterPreview
            portrait={portrait}
            look={look}
            onReady={setShown}
            onPending={setPending}
            zoom={zoom}
            setZoom={setZoom}
          />
        )}
        <div role="status" className={toast}>
          {saveFailed && t('saveError')}
        </div>
      </section>
      <section className={cx(sceneGlassPanelClass, catalog)} aria-label={t('entry')}>
        <div className={tabs}>
          {categories.map(key => (
            <button
              type="button"
              key={key}
              className={tab}
              aria-pressed={key === category}
              onClick={() => {
                if (category === key) return;
                setSlot(groups[key][0]);
                setZoom(key === 'face');
              }}
            >
              <ClosetIcon name={key} size={25} />
              {t(key)}
            </button>
          ))}
        </div>
        {sub.length > 1 && (
          <div className={pills}>
            {sub.map(key => (
              <button
                type="button"
                key={key}
                className={pill}
                aria-pressed={key === visibleSlot}
                disabled={key === 'bottom' && covered}
                onClick={() => {
                  setSlot(key);
                  setZoom(category === 'face');
                }}
              >
                {t(key)}
              </button>
            ))}
            {category === 'outfit' && covered && (
              <span className={note} role="status">
                {t('onePiece')}
              </span>
            )}
          </div>
        )}
        <div className={list} key={visibleSlot} role="group" aria-label={t(visibleSlot)}>
          {colorSlot && (
            <div
              className={cx(palette, colorSlot === 'skinColor' && skinPalette)}
              role="group"
              aria-label={t(colorSlot)}
            >
              {Object.entries(palettes[colorSlot]).map(([id, color]) => {
                const label = t('colors.' + id);
                const selected = look[colorSlot] === id;
                const applied = shown?.[colorSlot] === id;
                const busy = selected && !applied && pending === look && !!shown;
                return (
                  <button
                    key={id}
                    type="button"
                    className={colorSlot === 'skinColor' ? option : swatch}
                    disabled={!ready}
                    aria-label={label}
                    title={label}
                    aria-pressed={selected}
                    aria-busy={busy || undefined}
                    onClick={() => change({ ...look, [colorSlot]: id })}
                  >
                    <span
                      className={cx(sample, colorSlot === 'skinColor' && skinSample)}
                      style={{ '--swatch': color } as CSSProperties}
                    >
                      {busy ? (
                        <span aria-hidden className={spinner} />
                      ) : id === 'natural' ? (
                        <ClosetIcon name="undo" size={16} />
                      ) : selected && applied ? (
                        <ClosetIcon name="check" size={17} />
                      ) : null}
                    </span>
                    {colorSlot === 'skinColor' && label}
                  </button>
                );
              })}
            </div>
          )}
          {visibleSlot !== 'skin' &&
            parts[visibleSlot].map(id => {
              const selected = look[visibleSlot] === id;
              const applied = shown?.[visibleSlot] === id;
              const busy = selected && !applied && pending === look;
              const prefix =
                visibleSlot === 'top'
                  ? 'O'
                  : visibleSlot === 'bottom'
                    ? 'L'
                    : visibleSlot === 'shoe'
                      ? 'S'
                      : '';
              const label = t(prefix + id);
              const thumbnailPath = partImage(visibleSlot, id);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!ready}
                  className={option}
                  aria-pressed={selected}
                  aria-busy={busy || undefined}
                  onClick={() => change({ ...look, [visibleSlot]: id })}
                >
                  <span className={tile}>
                    {id === 'none' ? (
                      <ClosetIcon name="none" size={32} />
                    ) : (
                      <img
                        className={thumbnail}
                        width={256}
                        height={256}
                        src={thumbnailPath + '.webp'}
                        loading="lazy"
                        alt=""
                      />
                    )}
                    {selected && (applied || busy) && (
                      <span className={badge}>
                        {busy ? (
                          <span aria-hidden className={spinner} />
                        ) : (
                          <ClosetIcon name="check" size={16} />
                        )}
                      </span>
                    )}
                  </span>
                  {label}
                </button>
              );
            })}
        </div>
      </section>
      <dialog
        ref={confirmRef}
        role="alertdialog"
        aria-labelledby="closet-discard"
        className={cx(sceneGlassPanelClass, confirmPanel)}
      >
        <h2 id="closet-discard" className={question}>
          {t('discard')}
        </h2>
        <button
          type="button"
          className={cx(choice, keep)}
          onClick={() => confirmRef.current?.close()}
        >
          {t('keepEditing')}
        </button>
        <button type="button" className={cx(choice, discard)} onClick={close}>
          {t('leaveWithoutSaving')}
        </button>
      </dialog>
    </dialog>
  );
};

/** 배포된 썸네일은 캐시가 길어 변경한 파츠의 주소만 새 버전을 사용합니다. */
const partImage = (slot: Slot, id: Look[Slot]) => {
  if (slot === 'top' || slot === 'bottom' || slot === 'shoe') {
    const version = slot === 'top' && !(id === 'B1' || id === 'C3' || id === 'D3') ? 'v2' : 'v3';
    return '/models/closet/' + version + '/thumbs/' + slot + '-' + id;
  }
  return (slot === 'hair' ? hairAssets : closetAssets) + '/thumbs/' + id;
};
const page = css({
  position: 'fixed',
  inset: '0',
  zIndex: '[30]',
  '--scene-bleed': '0rem',
  border: 'none',
  margin: '0',
  padding: '0',
  maxWidth: '[none]',
  maxHeight: '[none]',
  width: 'full',
  overflow: 'hidden',
  background: 'transparent',
  '&::backdrop': { background: 'transparent' },
  '&:not([open])': { display: 'none' },
  height: '[100dvh]',
  display: 'grid',
  gridTemplateColumns: '[minmax(0,1.2fr) minmax(24rem,1fr)]',
  gridTemplateRows: '[var(--global-nav-height,4.5rem) minmax(0,1fr)]',
  '& button': { cursor: 'pointer', touchAction: 'manipulation' },
  '& button:disabled': { cursor: 'default', opacity: '[.4]' },
  '& :focus-visible': { outline: '[3px solid var(--colors-focus-ring)]' },
  _mobileLargeDown: {
    gridTemplateColumns: '[minmax(0,1fr)]',
    gridTemplateRows: '[var(--global-nav-height,4.5rem) min(45dvh,110vw) minmax(0,1fr)]',
  },
  '@media (orientation: landscape) and (max-height: 32rem)': {
    gridTemplateColumns: '[minmax(0,1fr) minmax(0,1fr)]',
    gridTemplateRows: '[var(--global-nav-height,4.5rem) minmax(0,1fr)]',
  },
});
const saveButton = css({
  pointerEvents: 'auto',
  flexShrink: '0',
  height: '10',
  px: { base: '4', md: '6' },
  ml: '1',
  borderRadius: 'full',
  fontWeight: 'bold',
  fontSize: 'sm',
  background: 'primary',
  color: 'white',
  boxShadow: '[0 .125rem .5rem rgb(0 0 0 / .14)]',
  _enabled: { _hover: { background: 'blue.700' } },
  '@media(max-width: 22rem)': { px: '2', ml: '0', fontSize: '[.8125rem]' },
});
const confirmPanel = css({
  '&&': { backgroundColor: '[rgb(255 255 255 / .96)]' },
  margin: 'auto',
  width: '[min(21rem,calc(100% - 2rem))]',
  color: 'text',
  textAlign: 'center',
  padding: '5',
  '&::backdrop': { background: '[rgb(19 29 43 / .38)]' },
});
const question = css({
  fontSize: '[1.125rem]',
  fontWeight: 'bold',
  lineHeight: '[1.45]',
  wordBreak: 'keep-all',
  textWrap: 'balance',
  padding: '[.5rem .5rem 1.5rem]',
});
const choice = css({
  width: 'full',
  minHeight: '11',
  _focusVisible: { outlineOffset: '[3px]' },
  borderRadius: 'full',
  fontWeight: 'semibold',
  fontSize: 'sm',
  padding: '2',
});
const keep = css({ background: 'primary', color: 'white', _hover: { background: 'blue.700' } });
const discard = css({ mt: '2', color: 'text', _hover: { background: 'surfaceMuted' } });
const studio = css({
  gridRow: '[2]',
  position: 'relative',
  overflow: 'hidden',
  minWidth: '0',
  minHeight: '0',
});
const blur = css({
  backdropFilter: '[blur(.125rem)]',
  '[data-scene-quality=low] &': { backdropFilter: '[none]' },
});
const toast = css({
  position: 'absolute',
  left: '[50%]',
  transform: '[translateX(-50%)]',
  top: '5',
  maxWidth: '[75%]',
  width: '[max-content]',
  textAlign: 'center',
  fontSize: 'sm',
  fontWeight: 'semibold',
  borderRadius: 'full',
  background: 'zinc.800',
  color: 'white',
  boxShadow: '[0 .2rem .6rem #1f293726]',
  px: '5',
  py: '3',
  pointerEvents: 'none',
  _empty: { display: 'none' },
});
const catalog = css({
  gridRow: '[-2]',
  '&&': {
    borderRadius: '[1.75rem]',
    margin: '[1rem 1rem 1rem 0]',
    _mobileLargeDown: { borderRadius: '[1.625rem 1.625rem 0 0]', margin: '0' },
    '@media (orientation: landscape) and (max-height: 32rem)': {
      margin: '[.5rem .5rem .5rem 0]',
      borderRadius: '[1.25rem]',
    },
  },
  minWidth: '0',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  minHeight: '0',
  paddingInline: '[clamp(1.5rem,3.2vw,4rem)]',
  _mobileLargeDown: { paddingInline: '[clamp(.875rem,4vw,1.5rem)]' },
});
const tabs = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(4,minmax(0,1fr))]',
  borderBottom: '[1px solid var(--colors-border)]',
  pt: '4',
  _mobileLargeDown: { pt: '0' },
  '@media (max-height: 32rem)': { pt: '0' },
});
const tab = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 'semibold',
  fontSize: '[1rem]',
  paddingBlock: '[1.25rem]',
  color: 'muted',
  position: 'relative',
  _hover: { color: 'primary' },
  '&[aria-pressed=true]': {
    color: 'primary',
    fontWeight: 'bold',
    _after: {
      content: '""',
      position: 'absolute',
      bottom: '[-.0625rem]',
      height: '[.1875rem]',
      background: 'primary',
      width: '[85%]',
      borderRadius: 'full',
    },
  },
  _tabletDown: { fontSize: '[.8125rem]', paddingBlock: '[.75rem]', gap: '1' },
  '@media(max-height: 32rem)': { paddingBlock: '[.4rem]', '& svg': { display: 'none' } },
});
const note = css({
  color: 'muted',
  fontSize: '[.8125rem]',
  lineHeight: '[1.3]',
  wordBreak: 'keep-all',
});
const pills = css({
  flexWrap: 'wrap',
  display: 'flex',
  alignItems: 'center',
  gap: '2',
  pt: '5',
  _tabletDown: { pt: '3' },
});
const pill = css({
  flexShrink: '0',
  fontSize: 'sm',
  fontWeight: 'semibold',
  borderRadius: 'full',
  padding: '[.5rem 1.25rem]',
  background: 'surfaceMuted',
  '&[aria-pressed=true]': { background: 'primary', color: 'white' },
  _tabletDown: { padding: '[.375rem .875rem]' },
});
const list = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(4,minmax(0,1fr))]',
  gap: '[clamp(.625rem,1.1vw,1.25rem)]',
  rowGap: '[clamp(1rem,1.5vw,1.75rem)]',
  alignContent: 'start',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  scrollbarWidth: '[thin]',
  padding: '[clamp(1.25rem,2vw,2.25rem) .25rem max(2rem,env(safe-area-inset-bottom))]',
  marginInline: '[-.25rem]',
  _tabletDown: { pt: '4', rowGap: '3', columnGap: '2' },
  '@media(max-width: 22rem)': { gridTemplateColumns: '[repeat(3,minmax(0,1fr))]' },
});
const palette = css({
  gridColumn: '[1 / -1]',
  display: 'grid',
  gridTemplateColumns: '[repeat(8,minmax(0,1fr))]',
  marginBlock: '[-.375rem]',
});
const skinPalette = css({
  '&&': {
    gridTemplateColumns: '[repeat(5,minmax(0,1fr))]',
    gap: '2',
    marginBlock: '2',
    '& button': { gap: '3' },
  },
});
const skinSample = css({
  '&&': { width: '[min(3.75rem, 82%)]' },
});
const swatch = css({
  display: 'grid',
  height: '11',
  placeItems: 'center',
  borderRadius: 'full',
  _focusVisible: { outlineOffset: '[-2px]' },
});
const sample = css({
  display: 'grid',
  placeItems: 'center',
  width: '[min(2rem, 72%)]',
  aspectRatio: '[1]',
  borderRadius: 'full',
  backgroundColor: '[var(--swatch)]',
  color: 'white',
  boxShadow: '[inset 0 0 0 1px rgb(0 0 0 / .12)]',
  '& svg': { filter: '[drop-shadow(0 1px 1px rgb(0 0 0 / .58))]' },
  'button[aria-pressed=false]:hover &': {
    outline: '[2px solid var(--colors-blue-300)]',
    outlineOffset: '[2px]',
  },
  'button[aria-pressed=true] &': {
    boxShadow: '[0 0 0 2px white, 0 0 0 4px var(--colors-primary)]',
  },
});
const option = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '2',
  fontSize: '[.875rem]',
  lineHeight: '[1.3]',
  fontWeight: 'medium',
  borderRadius: '[1rem]',
  overflowWrap: 'anywhere',
  wordBreak: 'keep-all',
  _tabletDown: { fontSize: '[.75rem]', gap: '1.5' },
  '&[aria-pressed=true]': { color: 'primary', fontWeight: 'bold' },
});
const tile = css({
  position: 'relative',
  width: 'full',
  aspectRatio: '[1]',
  background: '[rgb(255 255 255 / .64)]',
  border: '[2px solid rgb(255 255 255 / .6)]',
  borderRadius: '[clamp(.85rem,1.4vw,1.375rem)]',
  display: 'grid',
  placeItems: 'center',
  color: 'muted',
  'button:hover &': { borderColor: 'blue.300' },
  'button[aria-pressed=true] &': { background: 'primarySubtle', borderColor: 'primary' },
});
const thumbnail = css({
  position: 'absolute',
  width: '[92%]',
  height: '[92%]',
  objectFit: 'contain',
  userSelect: 'none',
  pointerEvents: 'none',
  filter: '[drop-shadow(0 .2rem .15rem #1f29371c)]',
});
const badge = css({
  position: 'absolute',
  right: '[.32rem]',
  top: '[.32rem]',
  background: 'primary',
  color: 'white',
  display: 'grid',
  placeItems: 'center',
  width: '[1.375rem]',
  aspectRatio: '[1]',
  borderRadius: 'full',
  _tabletDown: { width: '[1.125rem]', right: '[.15rem]', top: '[.15rem]' },
});

const spinner = css({
  width: '3',
  aspectRatio: '[1]',
  border: '[2px solid currentColor]',
  borderTopColor: 'transparent',
  borderRadius: 'full',
  animation: 'spin',
  _motionReduce: { animation: '[none]' },
});
