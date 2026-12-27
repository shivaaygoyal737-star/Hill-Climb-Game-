import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { STAGES, goalText } from '../game/data/stages';
import { engine } from '../game/engine';
import type { EndReason, StageId } from '../game/types';
import { clamp, formatInt } from '../game/util';
import { affordable, applyRun, getSave, update, useSave, type RunSummary } from '../store/save';
import { cn } from '../utils/cn';
import { Coin, Icon, Key, Sign, formatTime, useCount, useProfile } from './kit';
import type { Go } from './nav';
import { SoundControls } from './Settings';

type Side = 'gas' | 'brake';

/** The whole screen is a pedal: left half brakes, right half drives. */
function PedalZone() {
  const down = useRef(new Map<number, Side>());
  const sync = () => {
    const sides = [...down.current.values()];
    engine.pedal('gas', sides.includes('gas'));
    engine.pedal('brake', sides.includes('brake'));
  };
  const side = (e: PointerEvent): Side => (e.clientX < window.innerWidth / 2 ? 'brake' : 'gas');
  const start = (e: PointerEvent) => {
    engine.audio.unlock();
    down.current.set(e.pointerId, side(e));
    sync();
  };
  const end = (e: PointerEvent) => {
    down.current.delete(e.pointerId);
    sync();
  };
  useEffect(() => () => engine.release(), []);
  return (
    <div
      className="absolute inset-0 touch-none"
      onPointerDown={start}
      onPointerMove={(e) => {
        if (down.current.has(e.pointerId) && down.current.get(e.pointerId) !== side(e)) start(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={end}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

function Hud({ stageId, onPause }: { stageId: StageId; onPause: () => void }) {
  const { settings, taught, coins: banked } = useSave();
  const profile = useProfile(stageId);
  const fuelBar = useRef<HTMLSpanElement>(null);
  const fuelBox = useRef<HTMLDivElement>(null);
  const coins = useRef<HTMLSpanElement>(null);
  const score = useRef<HTMLSpanElement>(null);
  const distance = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLSpanElement>(null);
  const needle = useRef<SVGGElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const travelled = useRef<SVGRectElement>(null);
  const gas = useRef<HTMLDivElement>(null);
  const brake = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState(!taught);
  // The balance when the run began; coins picked up are added on top.
  const [start] = useState(banked);

  useEffect(() => {
    const text = (el: HTMLElement | null, v: string) => {
      if (el && el.textContent !== v) el.textContent = v;
    };
    let shown = 0;
    engine.onHud = (s) => {
      const fuel = s.fuel / s.stats.fuel;
      if (fuelBar.current) {
        fuelBar.current.style.transform = `scaleX(${fuel.toFixed(3)})`;
        fuelBar.current.style.backgroundColor = fuel > 0.45 ? '#5FBF3F' : fuel > 0.2 ? '#FFC93C' : '#FF5A3C';
      }
      fuelBox.current?.classList.toggle('blink', fuel < 0.2 && s.state === 'running');
      text(coins.current, formatInt(start + s.pickupCoins + s.stuntCoins + s.distanceCoins));
      text(score.current, formatInt(s.score));
      text(distance.current, `${Math.floor(s.distance)} m`);
      const kmh = s.vehicle.speed * 3.6;
      shown += (kmh - shown) * 0.2;
      text(speed.current, String(Math.round(shown)));
      needle.current?.setAttribute('transform', `rotate(${-120 + clamp(shown / 130, 0, 1) * 240} 50 50)`);
      const pct = clamp((s.vehicle.x / profile.length) * 100, 0, 100);
      if (marker.current) marker.current.style.left = `${pct}%`;
      travelled.current?.setAttribute('width', String(pct));
      const { gas: g, brake: b } = engine.input;
      if (gas.current) gas.current.dataset.on = String(g);
      if (brake.current) brake.current.dataset.on = String(b);
      if (s.distance > 40) {
        setHint(false);
        if (!getSave().taught) update((d) => void (d.taught = true));
      }
    };
    return () => {
      engine.onHud = null;
    };
  }, [profile.length, start]);

  return (
    <div className="pointer-events-none absolute inset-0 [padding:max(.65rem,env(safe-area-inset-top))_max(.75rem,env(safe-area-inset-right))_max(.75rem,env(safe-area-inset-bottom))_max(.75rem,env(safe-area-inset-left))]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 desk:gap-5 desk:p-2 desk:[zoom:1.3]">
        <div className="space-y-1.5">
          <div ref={fuelBox} className="hud-plate flex h-10 items-center gap-2 pr-3 pl-2" role="img" aria-label="Fuel">
            <Icon name="fuel" className="size-6 text-[#FF7A5C]" />
            <span className="relative block h-4 w-[clamp(84px,17vw,210px)] overflow-hidden rounded-[5px] bg-white/18">
              <span ref={fuelBar} className="absolute inset-0 origin-left" />
              {[25, 50, 75].map((t) => (
                <span key={t} className="absolute inset-y-0 w-0.5 bg-ink/45" style={{ left: `${t}%` }} />
              ))}
            </span>
          </div>
          <div className="hud-plate flex h-9 w-fit items-center gap-2 pr-3 pl-2.5 text-lg font-semibold">
            <Coin />
            <span ref={coins}>{formatInt(start)}</span>
          </div>
        </div>

        <div className="hud-plate mx-auto w-full max-w-[420px] px-3 pt-1.5 pb-1 tall:col-span-3 tall:row-start-2 tall:max-w-none">
          <div className="relative h-7 desk:h-9">
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full">
              <defs>
                <clipPath id="travelled">
                  <rect ref={travelled} x="0" y="0" width="0" height="100" />
                </clipPath>
              </defs>
              <path d={profile.area} fill="#fff" fillOpacity={0.26} />
              <path d={profile.area} fill="#FFC93C" clipPath="url(#travelled)" />
            </svg>
            {profile.cans.map((x) => (
              <span key={x} aria-hidden className="absolute bottom-0 h-2 w-1.5 -translate-x-1/2 rounded-[1px] bg-[#FF5A3C]" style={{ left: `${x}%` }} />
            ))}
            <span ref={marker} aria-hidden className="absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded bg-cream" />
          </div>
          <p className="flex justify-between text-[15px] leading-tight">
            <span ref={distance} className="text-[17px] font-bold">0 m</span>
            <span className="opacity-80">{profile.length} m</span>
          </p>
        </div>

        <div className="flex items-start gap-2 tall:col-start-3 tall:row-start-1">
          <p className="hud-plate px-3 py-1 text-right leading-tight">
            <span className="block text-[13px] opacity-80">Score</span>
            <span ref={score} className="block min-w-14 text-lg font-bold">0</span>
          </p>
          <button type="button" aria-label="Pause" onClick={onPause} className="hud-plate pointer-events-auto grid size-12 place-items-center">
            <Icon name="pause" />
          </button>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between px-4 pb-5 [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))] desk:px-8 desk:pb-8">
        <PedalView ref_={brake} show={settings.pedals} label="Brake" rim="#E8452E" className="h-[92px] w-[88px] desk:h-[116px] desk:w-[112px]" hint={hint ? { key: '←', text: 'Slows, then reverses. In the air it tips you forward.' } : null} side="left" />

        <div className="relative -mb-2 h-[78px] w-[104px] desk:h-[96px] desk:w-[128px]" role="img" aria-label="Speed">
          <svg aria-hidden viewBox="0 0 100 76" className="size-full">
            <path d="M14.500 70.500A41 41 0 1 1 85.500 70.500Z" fill="#1B2032" fillOpacity={0.88} />
            <path d="M22.300 66A32 32 0 1 1 77.700 66" fill="none" stroke="#fff" strokeOpacity={0.26} strokeWidth={6} />
            <path d="M69.500 24.700A32 32 0 0 1 77.700 66" fill="none" stroke="#FF5A3C" strokeWidth={6} />
            <g ref={needle}>
              <path d="M50 50V17" stroke="#FFC93C" strokeWidth={4.500} strokeLinecap="round" />
            </g>
            <circle cx="50" cy="50" r="14.500" fill="#1B2032" />
          </svg>
          <p className="absolute inset-x-0 top-[49%] text-center leading-none text-cream desk:top-[45%]">
            <span ref={speed} className="block text-[19px] font-bold desk:text-[23px]">0</span>
            <span className="block text-[12px] desk:text-[13px]">km/h</span>
          </p>
        </div>

        <PedalView ref_={gas} show={settings.pedals} label="Gas" rim="#5FBF3F" className="h-[112px] w-[84px] desk:h-[142px] desk:w-[106px]" hint={hint ? { key: '→', text: 'Hold to climb. In the air it tips you back.' } : null} side="right" />
      </div>
    </div>
  );
}

function PedalView({ ref_, show, label, rim, className, hint, side }: {
  ref_: React.RefObject<HTMLDivElement | null>;
  show: boolean;
  label: string;
  rim: string;
  className: string;
  hint: { key: string; text: string } | null;
  side: 'left' | 'right';
}) {
  return (
    <div className="relative">
      {hint && (
        <Sign className={cn('drop-in absolute bottom-full mb-4 w-[172px] px-4 py-3 text-[15px] leading-snug small:[zoom:0.82]', side === 'left' ? 'left-0' : 'right-0')}>
          <strong className="font-display text-base font-normal">{label}</strong>
          <span className="mx-1.5 hidden rounded-md bg-ink px-1.5 text-cream pointer-fine:inline">{hint.key}</span>
          <br />
          {hint.text}
        </Sign>
      )}
      {show && (
        <div ref={ref_} data-on="false" className={cn('pedal p-2.5', className)} style={{ '--rim': rim } as React.CSSProperties}>
          <div className="grid size-full place-items-center">
            <span className="rounded bg-ink px-1.5 py-1 font-display text-[13px] leading-none text-cream desk:text-base">{label}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Paused({ onResume, onRestart, onQuit }: { onResume: () => void; onRestart: () => void; onQuit: () => void }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-ink/50 p-4" role="dialog" aria-modal aria-label="Paused">
      <Sign className="drop-in w-full max-w-[380px] px-6 py-5">
        <h2 className="font-display text-[28px] leading-none">Paused</h2>
        <div className="mt-2">
          <SoundControls />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Key autoFocus className="col-span-2" onClick={onResume}>
            <Icon name="play" className="size-5" /> Resume
          </Key>
          <Key tone="cream" onClick={onRestart}>
            <Icon name="retry" className="size-5" /> Restart
          </Key>
          <Key tone="cream" onClick={onQuit}>
            <Icon name="peaks" className="size-5" /> Quit
          </Key>
        </div>
      </Sign>
    </div>
  );
}

const ENDINGS: Record<Exclude<EndReason, 'finished'>, { title: string; note: string }> = {
  head: { title: 'Wrecked', note: 'Keep the driver off the ground when you land.' },
  flipped: { title: 'On the roof', note: 'Two seconds upside down and the wheels let go.' },
  fuel: { title: 'Out of fuel', note: 'No more cans on this road.' },
  lava: { title: 'Into the lava', note: 'Hit the ramps with more speed.' },
  fall: { title: 'Into the gap', note: 'Hit the ramps with more speed.' },
};

function Results({ summary, go, onRetry, onNext }: { summary: RunSummary; go: Go; onRetry: () => void; onNext: () => void }) {
  const { result: r, lines, goals, unlocked } = summary;
  const save = useSave();
  const stage = STAGES[r.stage];
  const profile = useProfile(r.stage);
  const total = useCount(summary.total, 1100, 0);
  const ready = affordable(save);
  const pct = (r.distance / stage.length) * 100;
  const can = profile.nextCan(r.distance);

  const title = r.finished ? `${stage.name} finished` : ENDINGS[r.reason as keyof typeof ENDINGS].title;
  const note = r.finished
    ? `${formatTime(r.time)} on the clock with ${Math.round(r.fuelLeft)}% fuel left.`
    : r.reason === 'fuel' && can
      ? `The next can was ${Math.ceil(can - r.distance)} m away.`
      : ENDINGS[r.reason as keyof typeof ENDINGS].note;

  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden bg-ink/40 p-3" role="dialog" aria-modal aria-label={title}>
      <Sign className="drop-in flex max-h-[calc(100dvh-1.5rem)] small:max-h-[calc(120dvh-1.5rem)] small:[zoom:0.82] w-full max-w-[420px] flex-col p-1.5 wide:max-w-[760px] desk:max-w-[860px] desk:[zoom:1.15]">
        <div className="scroller grid min-h-0 gap-x-8 gap-y-3 px-5 pt-4 pb-2 short:pt-3 wide:grid-cols-[1.1fr_1fr] desk:px-7 desk:pt-6">
          <div>
            <h2 className={cn('font-display text-[27px] leading-tight short:text-[22px] desk:text-[36px]', r.finished ? 'text-leaf' : 'text-tomato')}>{title}</h2>
            <p className="text-[16px] leading-snug desk:text-lg">{note}</p>

            <div className="mt-3 short:mt-2">
              <div className="relative h-11 short:h-9">
                <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full">
                  <clipPath id="reached">
                    <rect width={pct} height="100" />
                  </clipPath>
                  <path d={profile.area} fill="#1B2032" fillOpacity={0.16} />
                  <path d={profile.area} fill={stage.theme.sign} clipPath="url(#reached)" />
                </svg>
                <span aria-hidden className="absolute -top-1 bottom-0 w-[3px] -translate-x-1/2 rounded bg-ink" style={{ left: `${pct}%` }} />
              </div>
              <p className="mt-1 flex items-baseline justify-between text-[16px]">
                <span>
                  <strong className="text-lg">{r.distance} m</strong> of {stage.length} m
                </span>
                {summary.newBest && <span className="rounded-md bg-mustard px-2 font-bold">New best</span>}
              </p>
            </div>

            <ul className="mt-2 space-y-1 text-[16px]">
              {goals.map((g, i) => (
                <li key={i} className={cn('flex items-center gap-2', !g.now && 'opacity-65')}>
                  <span className={cn('grid size-5 shrink-0 place-items-center rounded-md border-2 border-ink', g.now ? 'bg-leaf text-white' : 'bg-white')}>
                    {g.now && <Icon name="check" className="size-4 stroke-[4]" />}
                  </span>
                  {goalText(g.goal)}
                  {g.now && !g.before && <strong className="ml-auto text-leaf">New</strong>}
                </li>
              ))}
            </ul>
            {r.finished && stage.index === 7 && (
              <p className="mt-2.5 rounded-lg bg-ink px-3 py-2 text-[16px] font-semibold text-cream">That was the last road. The ram is out of mountains.</p>
            )}
            {unlocked && (
              <p className="mt-2.5 flex items-center gap-2 rounded-lg px-3 py-2 text-[16px] font-semibold text-white" style={{ background: STAGES[unlocked].theme.sign }}>
                <Icon name="peaks" className="size-5" /> {STAGES[unlocked].name} is open
              </p>
            )}
          </div>

          <div className="flex flex-col">
            <dl className="space-y-1 text-[16px]">
              {lines.map((l, i) => (
                <div key={i} className="flex justify-between gap-4">
                  <dt>{l.label}</dt>
                  <dd className="font-semibold">+{formatInt(l.coins)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-2 flex items-center justify-between border-t-3 border-ink pt-2">
              <span className="text-[17px] font-semibold">Coins earned</span>
              <span className="flex items-center gap-2 font-display text-[24px] leading-none">
                <Coin className="size-6" />
                {formatInt(total)}
              </span>
            </div>
            <p className="mt-2 flex justify-between text-[16px]">
              <span>Score</span>
              <span className="font-semibold">
                {formatInt(r.score)}
                {summary.newScore && <span className="ml-2 rounded-md bg-mustard px-2 font-bold">Record</span>}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 px-5 pt-2 pb-4 desk:px-7 desk:pb-6">
          <Key tone="cream" className="min-w-[108px] flex-1" onClick={() => go('stages')}>
            Stages
          </Key>
          <Key tone="cream" className="min-w-[140px] flex-1" onClick={() => go('upgrades')}>
            Upgrades
            {ready > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-md bg-tomato px-1 font-sans text-[15px] font-bold text-white">{ready}</span>}
          </Key>
          {r.finished && stage.index < 7 ? (
            <>
              <Key tone="cream" className="min-w-[108px] flex-1" onClick={onRetry}>
                Again
              </Key>
              <Key autoFocus className="min-w-[150px] flex-[1.6]" onClick={onNext}>
                Next road
              </Key>
            </>
          ) : (
            <Key autoFocus className="min-w-[150px] flex-[1.6]" onClick={onRetry}>
              <Icon name="retry" className="size-5" /> {r.finished ? 'Drive again' : 'Try again'}
            </Key>
          )}
        </div>
      </Sign>
    </div>
  );
}

export function Play({ go }: { go: Go }) {
  const [stageId, setStageId] = useState(() => getSave().stage);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<'drive' | 'paused' | 'over'>('drive');
  const [summary, setSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    setPhase('drive');
    setSummary(null);
    engine.audio.unlock();
    engine.setScene({ kind: 'run', stage: stageId });
  }, [stageId, run]);

  useEffect(() => {
    engine.onOver = (r) => {
      setSummary(applyRun(r));
      setPhase('over');
    };
    engine.onPauseKey = () => setPhase((p) => (p === 'drive' ? 'paused' : p === 'paused' ? 'drive' : p));
    return () => {
      engine.onOver = null;
      engine.onPauseKey = null;
      engine.audio.stopEngine();
    };
  }, []);

  useEffect(() => engine.setPaused(phase === 'paused'), [phase]);

  const next = () => {
    const id = Object.values(STAGES)[STAGES[stageId].index + 1].id;
    update((d) => void (d.stage = id));
    setStageId(id);
  };

  return (
    <div className="absolute inset-0">
      {phase === 'drive' && <PedalZone />}
      {phase !== 'over' && <Hud key={`${stageId}:${run}`} stageId={stageId} onPause={() => setPhase('paused')} />}
      {phase === 'paused' && <Paused onResume={() => setPhase('drive')} onRestart={() => setRun((n) => n + 1)} onQuit={() => go('stages')} />}
      {phase === 'over' && summary && <Results summary={summary} go={go} onRetry={() => setRun((n) => n + 1)} onNext={next} />}
    </div>
  );
}
