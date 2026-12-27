import { useEffect, useMemo, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { STAGES } from '../game/data/stages';
import { engine } from '../game/engine';
import { getTrack } from '../game/sim/track';
import type { StageId } from '../game/types';
import { formatInt } from '../game/util';
import { useSave } from '../store/save';
import { cn } from '../utils/cn';

// --- icons -------------------------------------------------------------------

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M5 13l5 5 9-11',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  retry: 'M19 12a7 7 0 1 1-2.200-5.100M19.500 3.500v4.500H15',
  wrench: 'M14.500 5.500a4.500 4.500 0 0 0-5.600 5.600l-5.200 5.200a2 2 0 0 0 0 2.900l1.100 1.100a2 2 0 0 0 2.900 0l5.200-5.200a4.500 4.500 0 0 0 5.600-5.600l-2.700 2.700-2.900-.8-.8-2.900z',
  up: 'M12 19V6M6 11.500l6-6 6 6',
  peaks: 'M2.500 19l6.500-12 4 7 2-3 6.500 8z',
  sliders: 'M4 7h9M18 7h2M15.500 4.500v5M4 17h2M11 17h9M8.500 14.500v5',
  engine: 'M4 11h3l2-3h6l2 3h3v6h-3l-2 2.500H9L7 17H4zM12 8V4.500M8.500 4.500h7',
  suspension: 'M7.500 3h9M7.500 21h9M9 6l6 2.500-6 2.500 6 2.500-6 2.500 6 2',
  tyres: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM12 4v2.500M12 17.500V20M4 12h2.500M17.500 12H20',
  fuel: 'M6 9l3-3h9v14H6zM10 6V3.500h5M12 10.500c1.800 2.200 2.300 3 2.300 4a2.300 2.300 0 0 1-4.600 0c0-1 .5-1.800 2.300-4z',
  stability: 'M3 8.500h18v7H3zM9 8.500v7M15 8.500v7M12 11v2',
  music: 'M9 17.500V6l10-2v11.500M9 17.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  sound: 'M4 9.500v5h3.500L13 19V5L7.500 9.500zM16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  rotate: 'M4 15V5h7v14H8M14 19h6v-7h-6M15 5a5 5 0 0 1 4 4M19 6v3h-3',
} as const;

export type IconName = keyof typeof ICONS | 'play' | 'pause';

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-6 shrink-0', className)} fill="none" stroke="currentColor" strokeWidth={2.7} strokeLinecap="round" strokeLinejoin="round">
      {name === 'play' ? (
        <path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor" />
      ) : name === 'pause' ? (
        <path d="M8 5v14M16 5v14" strokeWidth={4.500} />
      ) : (
        <path d={ICONS[name]} />
      )}
    </svg>
  );
}

export function Coin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-5 shrink-0', className)}>
      <circle cx="12" cy="12" r="10.400" fill="#E8912D" stroke="#1B2032" strokeWidth="2.200" />
      <circle cx="12" cy="12" r="7.400" fill="#FFC93C" />
      <path d="M14.500 8.500A4.300 4.300 0 1 0 16 13.200a2.700 2.700 0 0 0-4.900-1.500" fill="none" stroke="#B4640F" strokeWidth="2.300" strokeLinecap="round" />
    </svg>
  );
}

// --- signs and buttons ---------------------------------------------------------

export function Sign({ children, className, color, line, style, light = !color }: {
  children: ReactNode;
  className?: string;
  color?: string;
  line?: string;
  style?: CSSProperties;
  light?: boolean;
}) {
  return (
    <div className={cn('sign', light && 'on-light', className)} style={{ ...(color ? { '--face': color, '--line': line ?? '#ffffffd9', color: '#fff' } : {}), ...style } as CSSProperties}>
      {children}
    </div>
  );
}

export function Bolts() {
  return (
    <>
      {['left-[11px] top-[11px]', 'right-[11px] top-[11px]', 'left-[11px] bottom-[11px]', 'right-[11px] bottom-[11px]'].map((p) => (
        <span key={p} aria-hidden className={cn('absolute size-[9px] rounded-full border-2 border-ink bg-[#d8d3c4]', p)} />
      ))}
    </>
  );
}

const withClick = (onClick?: () => void) => () => {
  engine.audio.unlock();
  engine.audio.click();
  onClick?.();
};

const BOARDS = {
  mustard: { face: '#FFC93C', ink: '#1B2032', line: '#1B2032' },
  pine: { face: '#0F766C', ink: '#FFFFFF', line: '#FFFFFF' },
  tomato: { face: '#DD3B25', ink: '#FFFFFF', line: '#FFFFFF' },
  cream: { face: '#FFF6E3', ink: '#1B2032', line: '#1B2032' },
};

export function Board({ children, dir = 'right', tone, className, onClick, style, disabled }: {
  children: ReactNode;
  dir?: 'left' | 'right';
  tone: keyof typeof BOARDS;
  className?: string;
  onClick?: () => void;
  style?: CSSProperties;
  disabled?: boolean;
}) {
  const t = BOARDS[tone];
  const layers: [string, string][] = dir === 'right'
    ? [['0', '#1B2032'], ['3px 5px 3px 3px', t.face], ['7px 12px 7px 7px', t.line], ['9px 15px 9px 9px', t.face]]
    : [['0', '#1B2032'], ['3px 3px 3px 5px', t.face], ['7px 7px 7px 12px', t.line], ['9px 9px 9px 15px', t.face]];
  return (
    <button type="button" data-dir={dir} disabled={disabled} onClick={withClick(onClick)} className={cn('board', className)} style={{ color: t.ink, ...style }}>
      {layers.map(([inset, background]) => (
        <span key={inset} aria-hidden className="plate" style={{ inset, background }} />
      ))}
      {children}
    </button>
  );
}

export function Key({ tone, className, onClick, silent, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'cream' | 'tomato' | 'pine';
  onClick?: () => void;
  /** The handler plays its own sound. */
  silent?: boolean;
}) {
  return <button type="button" data-tone={tone} className={cn('key', className)} onClick={silent ? onClick : withClick(onClick)} {...rest} />;
}

export function Price({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Coin className="size-[1.15em]" />
      {formatInt(value)}
    </span>
  );
}

/** Eases a number towards its new value. */
export function useCount(value: number, ms = 700, first = value) {
  const [shown, setShown] = useState(first);
  useEffect(() => {
    const from = shown;
    if (from === value) return;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - t0) / ms);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
    // Only a new target should restart the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, ms]);
  return shown;
}

export function Purse({ className }: { className?: string }) {
  const { coins } = useSave();
  const shown = useCount(coins, 500);
  return (
    <div className={cn('hud-plate flex h-11 items-center gap-2 pr-4 pl-3 text-xl font-semibold', className)} role="status" aria-label={`${formatInt(coins)} coins`}>
      <Coin className="size-6" />
      {formatInt(shown)}
    </div>
  );
}

export function TopBar({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return (
    <header className="relative z-10 flex items-center gap-3 px-4 pt-3 [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))]">
      <button type="button" aria-label="Back" onClick={withClick(onBack)} className="hud-plate grid size-11 shrink-0 place-items-center">
        <Icon name="back" />
      </button>
      <h1 className="hud-plate flex h-11 min-w-0 items-center truncate px-4 font-display text-lg leading-none">{title}</h1>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <Purse />
      </div>
    </header>
  );
}

// --- form controls -------------------------------------------------------------

export function Range({ label, icon, value, onChange }: { label: string; icon: IconName; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3">
      <Icon name={icon} />
      <span className="w-14 text-[17px] font-medium">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="range min-w-0 flex-1"
        style={{ '--v': `${value * 100}%` } as CSSProperties}
      />
      <span className="w-9 text-right text-[15px]">{Math.round(value * 100)}</span>
    </label>
  );
}

export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={withClick(() => onChange(!on))} className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-[17px] font-medium">
      {label}
      <span aria-hidden className={cn('relative h-7 w-13 shrink-0 rounded-[10px] border-3 border-ink transition-colors', on ? 'bg-leaf' : 'bg-[#cfc7b6]')}>
        <span className={cn('absolute -top-[3px] -left-[3px] size-7 rounded-[10px] border-3 border-ink bg-cream transition-transform', on && 'translate-x-6')} />
      </span>
    </button>
  );
}

// --- route profile -------------------------------------------------------------

/** The real shape of a stage's road, as an SVG path in a 0-100 by 0-100 box. */
export function useProfile(id: StageId) {
  return useMemo(() => {
    const track = getTrack(STAGES[id]);
    const n = 150;
    const ys: number[] = [];
    for (let i = 0; i <= n; i++) ys.push(track.roadAt((i / n) * track.length));
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    const y = (i: number) => 92 - ((ys[i] - lo) / Math.max(1, hi - lo)) * 84;
    const line = ys.map((_, i) => `${i ? 'L' : 'M'}${((i / n) * 100).toFixed(2)} ${y(i).toFixed(1)}`).join('');
    return {
      line,
      area: `${line}L100 100L0 100Z`,
      cans: track.cans.map((c) => (c.x / track.length) * 100),
      length: track.length,
      nextCan: (from: number) => track.cans.find((c) => c.x > from + 1)?.x ?? null,
    };
  }, [id]);
}

export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
