import { useEffect, useState } from 'react';
import { STAGES, STAGE_LIST, goalText } from '../game/data/stages';
import { engine } from '../game/engine';
import type { StageId } from '../game/types';
import { formatInt, mix } from '../game/util';
import { buyStage, update, useSave } from '../store/save';
import { cn } from '../utils/cn';
import { Board, Icon, Key, Price, Sign, TopBar, formatTime, useProfile } from './kit';
import type { Go } from './nav';

/** Height of the campaign ridge at each stage, as a share of the strip. */
const RISE = [0.8, 0.72, 0.6, 0.63, 0.46, 0.38, 0.42, 0.2];

function Ridge({ selected, onSelect }: { selected: StageId; onSelect: (id: StageId) => void }) {
  const save = useSave();
  const n = STAGE_LIST.length;
  const w = 100 / n;
  return (
    <nav aria-label="Stages" className="relative z-10 h-[92px] tall:h-[104px] desk:h-[136px]">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {STAGE_LIST.map((s, i) => {
          const y = (k: number) => 100 * (k < 0 ? 0.86 : k >= n ? 0.12 : RISE[k]);
          const a = (y(i - 1) + y(i)) / 2;
          const b = (y(i) + y(i + 1)) / 2;
          const x = i * w;
          const top = `L${x + w * 0.22} ${y(i) + 1}L${x + w * 0.78} ${y(i)}L${x + w + 0.2} ${b}`;
          const open = save.unlocked.includes(s.id);
          const dim = (c: string) => (open ? c : mix(c, '#2A3046', 0.5));
          return (
            <g key={s.id}>
              <path d={`M${x} 101L${x} ${a}${top}L${x + w + 0.2} 101Z`} fill={dim(s.theme.soil[1])} />
              <path d={`M${x} ${a}${top}L${x + w + 0.2} ${b + 13}L${x + w * 0.78} ${y(i) + 13}L${x + w * 0.22} ${y(i) + 14}L${x} ${a + 13}Z`} fill={dim(s.theme.crust)} />
            </g>
          );
        })}
      </svg>
      {STAGE_LIST.map((s, i) => {
        const open = save.unlocked.includes(s.id);
        const done = save.stages[s.id].goals.filter(Boolean).length;
        const on = s.id === selected;
        return (
          <button
            key={s.id}
            type="button"
            aria-label={`${s.name}${open ? '' : ', locked'}`}
            aria-current={on ? 'true' : undefined}
            onClick={() => {
              engine.audio.unlock();
              engine.audio.tick();
              onSelect(s.id);
            }}
            className="absolute flex w-[12.500%] -translate-y-full flex-col items-center justify-end pb-0.5"
            style={{ left: `${i * w}%`, top: `${RISE[i] * 100 + 6}%`, minHeight: 48 }}
          >
            <span
              className={cn(
                'grid place-items-center rounded-[10px] border-3 border-ink font-display leading-none transition-transform',
                'size-10 text-base desk:size-13 desk:text-xl',
                on ? 'scale-115 bg-mustard text-ink' : open ? 'text-white' : 'bg-[#4A5068] text-[#C9CEDA]',
              )}
              style={open && !on ? { background: s.theme.sign } : undefined}
            >
              {open ? i + 1 : <Icon name="lock" className="size-5 desk:size-6" />}
            </span>
            <span aria-hidden className="mt-1 flex gap-[3px]">
              {[0, 1, 2].map((k) => (
                <span key={k} className={cn('size-[9px] rounded-full border-2 border-ink', k < done ? 'bg-mustard' : 'bg-cream/70')} />
              ))}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export function Stages({ go }: { go: Go }) {
  const save = useSave();
  const [selected, setSelected] = useState<StageId>(save.stage);
  const stage = STAGES[selected];
  const open = save.unlocked.includes(selected);
  const record = save.stages[selected];
  const profile = useProfile(selected);
  const previous = STAGE_LIST[stage.index - 1];
  const canPay = save.coins >= stage.unlockCost;

  useEffect(() => {
    // A short wait, so flicking through the stages does not build each one.
    const t = setTimeout(() => engine.setScene({ kind: 'demo', stage: selected, layout: 'stages' }), engine.session?.mode === 'garage' ? 0 : 90);
    return () => clearTimeout(t);
  }, [selected]);

  const select = (id: StageId) => {
    setSelected(id);
    if (save.unlocked.includes(id)) update((d) => void (d.stage = id));
  };

  const drive = () => {
    update((d) => void (d.stage = selected));
    go('play');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0;
      const next = STAGE_LIST[stage.index + step];
      if (step && next) {
        engine.audio.tick();
        select(next.id);
      } else if (e.code === 'Enter' && open && !(e.target instanceof HTMLButtonElement)) drive();
      else if (e.code === 'Escape') go('menu');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="absolute inset-0 flex flex-col small:[zoom:0.82]">
      <TopBar title="Pick a road" onBack={() => go('menu')} />

      <div className="flex min-h-0 flex-1 gap-3 px-4 pt-3 pb-2 [padding-left:max(1rem,env(safe-area-inset-left))] wide:items-start wide:justify-between tall:flex-col tall:justify-end desk:px-14 desk:pt-8">
        <Sign key={selected} color={stage.theme.sign} className="drop-in w-[350px] px-5 py-4 tall:w-full desk:w-[430px] desk:px-7 desk:py-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white font-display text-lg leading-none text-ink">{stage.index + 1}</span>
            <h2 className="font-display text-[25px] leading-none desk:text-[34px]">{stage.name}</h2>
          </div>
          <p className="mt-2 text-[15px] leading-snug desk:mt-3 desk:text-lg">{stage.blurb}</p>

          <div className="mt-2 flex items-end gap-3 short:hidden">
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="h-10 flex-1 desk:h-14">
              <path d={profile.area} fill="#ffffff" fillOpacity={0.24} />
              <path d={profile.line} fill="none" stroke="#fff" strokeWidth={2.500} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 text-[15px] font-semibold desk:text-base">
            <span>{stage.length} m</span>
            <span>{stage.road}</span>
            {stage.gravity !== 10 && <span>{(stage.gravity / 10).toFixed(2)} g</span>}
          </p>

          <ul className="mt-2 space-y-1 text-[15px] desk:mt-4 desk:space-y-2 desk:text-[17px]">
            {stage.goals.map((g, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={cn('grid size-5 shrink-0 place-items-center rounded-md border-2 border-white', record.goals[i] && 'bg-white')} style={{ color: stage.theme.sign }}>
                  {record.goals[i] && <Icon name="check" className="size-4 stroke-[4]" />}
                </span>
                <span className="flex-1">{goalText(g)}</span>
                {!record.goals[i] && <Price value={i ? stage.reward / 2 : stage.reward} className="font-semibold" />}
              </li>
            ))}
          </ul>
        </Sign>

        <div className="flex shrink-0 flex-col items-end gap-2 wide:mb-8 wide:self-end tall:mt-1 tall:mb-6 tall:w-full tall:flex-row-reverse desk:mb-14 tall:items-center tall:justify-between">
          {open ? (
            <>
              {record.runs > 0 && (
                <p className="hud-plate px-3 py-1.5 text-right text-[15px] leading-tight">
                  {record.time !== null ? `Best time ${formatTime(record.time)}` : `Best ${record.best} m`}
                  <br />
                  Score {formatInt(record.score)}
                </p>
              )}
              <Board tone="mustard" onClick={drive} className="h-[68px] justify-center text-[26px] tall:flex-1 desk:h-[88px] desk:px-16 desk:text-[36px]">
                Drive
              </Board>
            </>
          ) : (
            <Sign className="drop-in max-w-[300px] px-5 py-4 text-center tall:max-w-none tall:flex-1">
              <p className="text-[15px] leading-snug">
                Finish <strong>{previous.name}</strong> to open this road, or pay your way in.
              </p>
              <Key
                silent
                className="mt-2 w-full"
                disabled={!canPay}
                onClick={() => {
                  if (buyStage(selected)) engine.audio.buy();
                }}
              >
                Unlock <Price value={stage.unlockCost} />
              </Key>
              {!canPay && <p className="mt-1.5 text-sm">{formatInt(stage.unlockCost - save.coins)} coins short</p>}
            </Sign>
          )}
        </div>
      </div>

      <Ridge selected={selected} onSelect={select} />
    </div>
  );
}
