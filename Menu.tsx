import { useEffect, type CSSProperties } from 'react';
import { engine } from '../game/engine';
import { affordable, useSave } from '../store/save';
import { Board, Icon, Purse, type IconName } from './kit';
import { goFullscreen } from './Settings';
import type { Go } from './nav';

/** Letters that have been nailed up at different times by different people. */
const LETTERS: { l: string; r: number; y: number; paint?: string }[] = [
  { l: 'R', r: -5, y: 0.02 },
  { l: 'A', r: 3, y: -0.03 },
  { l: 'M', r: -2, y: 0.04 },
  { l: 'S', r: 4, y: -0.02, paint: '#2BC0B2' },
  { l: 'H', r: -3, y: 0.03 },
  { l: 'A', r: 2, y: -0.04 },
  { l: 'C', r: -4, y: 0.02 },
  { l: 'K', r: 3, y: -0.01, paint: '#FF6B4F' },
  { l: 'L', r: -2, y: 0.03 },
  { l: 'E', r: 0, y: 0, paint: '#FFF6E3' },
];

export function Logo() {
  return (
    <h1 aria-label="Ramshackle" className="logo isolate font-display text-[clamp(2.1rem,min(10vw,12vh),5.500rem)] leading-none tracking-[0.01em] whitespace-nowrap">
      {LETTERS.map(({ l, r, y, paint }, i) => (
        <span
          key={i}
          aria-hidden
          data-l={l}
          className={i === LETTERS.length - 1 ? 'loose' : undefined}
          style={{ '--paint': paint, ...(i < LETTERS.length - 1 && { transform: `rotate(${r}deg) translateY(${y}em)` }) } as CSSProperties}
        >
          {l}
        </span>
      ))}
    </h1>
  );
}

export function Menu({ go }: { go: Go }) {
  const save = useSave();
  const ready = affordable(save);

  useEffect(() => {
    engine.setScene({ kind: 'demo', stage: save.stage, layout: 'menu' });
  }, [save.stage]);

  const boards: { label: string; icon: IconName; to: Parameters<Go>[0]; tone: 'mustard' | 'pine' | 'tomato' | 'cream'; dir: 'left' | 'right'; tilt: number; badge?: number }[] = [
    { label: 'Play', icon: 'play', to: 'stages', tone: 'mustard', dir: 'right', tilt: -1.5 },
    { label: 'Garage', icon: 'wrench', to: 'garage', tone: 'pine', dir: 'left', tilt: 1.200 },
    { label: 'Upgrades', icon: 'up', to: 'upgrades', tone: 'tomato', dir: 'right', tilt: -0.8, badge: ready },
    { label: 'Settings', icon: 'sliders', to: 'settings', tone: 'cream', dir: 'left', tilt: 1.8 },
  ];

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute top-5 left-6 tall:inset-x-0 tall:top-[11%] tall:text-center desk:top-12 desk:left-14">
        <Logo />
        <p className="mt-3 w-fit rounded-lg bg-ink/88 px-3 py-1.5 text-[15px] text-cream tall:mx-auto desk:mt-6 desk:px-4 desk:py-2 desk:text-xl">
          One stubborn ram, eight bad roads.
        </p>
      </div>

      <Purse className="absolute top-3 right-4 desk:top-7 desk:right-9 desk:h-14 desk:pr-5 desk:text-2xl" />

      <nav aria-label="Main menu" className="absolute right-[7%] bottom-0 flex w-[270px] flex-col items-center gap-2 pb-7 tall:inset-x-0 tall:mx-auto tall:w-[290px] tall:gap-3 tall:pb-16 short:gap-1.5 short:pb-4 desk:right-[10%] desk:w-[400px] desk:gap-4 desk:pb-20">
        <div aria-hidden className="absolute -top-6 bottom-0 left-1/2 w-6 -translate-x-1/2 rounded-t-md border-3 border-b-0 border-ink bg-[#8A5F3E] shadow-[inset_-7px_0_0_#6E4A2F]" />
        {boards.map((b, i) => (
          <Board
            key={b.label}
            dir={b.dir}
            tone={b.tone}
            onClick={() => go(b.to)}
            className={i === 0 ? 'h-[76px] w-full justify-center text-[30px] short:h-[70px] desk:h-28 desk:text-[46px]' : 'h-[58px] w-[88%] justify-center text-xl short:h-[54px] desk:h-20 desk:text-[28px]'}
            style={{ transform: `rotate(${b.tilt}deg) translateX(${b.dir === 'right' ? 10 : -10}px)` }}
          >
            <span className="flex items-center gap-3">
              <Icon name={b.icon} className={i === 0 ? 'size-7 desk:size-10' : 'desk:size-8'} />
              {b.label}
              {Boolean(b.badge) && (
                <span className="grid h-6 min-w-6 place-items-center rounded-md bg-mustard px-1.5 font-sans text-[15px] font-bold text-ink" aria-label={`${b.badge} within budget`}>
                  {b.badge}
                </span>
              )}
            </span>
          </Board>
        ))}
      </nav>

      {/* Phones held upright: the game works, but there is much more road to see sideways. */}
      <button
        type="button"
        onClick={() => void goFullscreen()}
        className="hud-plate absolute inset-x-0 bottom-2 mx-auto hidden h-11 w-fit items-center gap-2 px-4 text-[15px] tall:pointer-coarse:flex"
      >
        <Icon name="rotate" className="size-5" /> Turn sideways for a wider view
      </button>
    </div>
  );
}
