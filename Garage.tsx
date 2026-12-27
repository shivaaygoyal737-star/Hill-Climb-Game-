import { useEffect, useRef, useState } from 'react';
import { MAX_LEVEL, UPGRADES, describeStat, ratings, upgradeCost } from '../game/data/upgrades';
import { VEHICLES } from '../game/data/vehicles';
import { engine } from '../game/engine';
import { vehiclePortrait } from '../game/render/vehicleArt';
import { UPGRADE_IDS, VEHICLE_IDS, type VehicleId } from '../game/types';
import { formatInt } from '../game/util';
import { affordable, buyUpgrade, buyVehicle, update, useSave } from '../store/save';
import { cn } from '../utils/cn';
import { Icon, Key, Price, Sign, TopBar } from './kit';
import type { Go } from './nav';

function Thumb({ id, on, owned, onPick }: { id: VehicleId; on: boolean; owned: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => ref.current && vehiclePortrait(ref.current, id, !owned);
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [id, owned]);
  const v = VEHICLES[id];
  return (
    <button
      type="button"
      aria-label={`${v.name}, ${v.type}${owned ? '' : `, ${formatInt(v.price)} coins`}`}
      aria-pressed={on}
      onClick={() => {
        engine.audio.unlock();
        engine.audio.tick();
        onPick();
      }}
      className={cn('relative flex h-[62px] min-w-0 flex-1 flex-col items-center justify-end rounded-xl border-3 border-ink p-1 desk:h-[92px]', on ? 'bg-mustard' : 'bg-cream')}
    >
      <canvas ref={ref} className="min-h-0 w-full flex-1" />
      {!owned && (
        <span className="absolute -top-2.5 rounded-md bg-ink px-1.5 py-0.5 text-[13px] leading-none font-semibold text-cream">
          {v.price >= 1000 ? `${v.price / 1000}k` : v.price}
        </span>
      )}
    </button>
  );
}

/** Shared frame: the live car on the left (or top), a sign on the right (or bottom). */
const Workshop = ({ children, bar }: { children: React.ReactNode; bar: React.ReactNode }) => (
  <div className="absolute inset-0 flex flex-col small:[zoom:0.82]">
    {bar}
    <div className="flex min-h-0 flex-1 px-4 pt-3 pb-3 [padding-bottom:max(.75rem,env(safe-area-inset-bottom))] [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))] wide:items-end wide:justify-between wide:gap-4 tall:flex-col tall:justify-end tall:gap-3 desk:px-10 desk:pb-10">
      {children}
    </div>
  </div>
);

export function Garage({ go }: { go: Go }) {
  const save = useSave();
  const [view, setView] = useState<VehicleId>(save.vehicle);
  const v = VEHICLES[view];
  const owned = save.owned.includes(view);
  const levels = save.levels[view];
  const short = v.price - save.coins;

  useEffect(() => {
    engine.setScene({ kind: 'garage', vehicle: view });
  }, [view]);

  const pick = (id: VehicleId) => {
    setView(id);
    if (save.owned.includes(id)) update((d) => void (d.vehicle = id));
  };

  return (
    <Workshop bar={<TopBar title="Garage" onBack={() => go('menu')} />}>
      <div className="flex gap-2 wide:max-w-[640px] wide:flex-1 tall:order-first desk:gap-3" role="group" aria-label="Vehicles">
        {VEHICLE_IDS.map((id) => (
          <Thumb key={id} id={id} on={id === view} owned={save.owned.includes(id)} onPick={() => pick(id)} />
        ))}
      </div>

      <Sign key={view} className="drop-in shrink-0 px-5 py-4 wide:w-[350px] wide:self-center short:py-3 desk:w-[420px] desk:px-7 desk:py-7">
        <p className="text-[15px] font-semibold text-tomato">{v.type}</p>
        <h2 className="font-display text-[24px] leading-tight desk:text-[31px]">{v.name}</h2>
        <p className="mt-1 text-[15px] leading-snug desk:mt-2 desk:text-[17px]">{v.blurb}</p>
        <dl className="mt-3 space-y-1.5 short:mt-1.5 short:space-y-0 desk:mt-5 desk:space-y-2.5">
          {Object.entries(ratings(v, levels)).map(([name, value]) => (
            <div key={name} className="flex items-center gap-3">
              <dt className="w-14 text-[15px] font-medium">{name}</dt>
              <dd className="h-3.5 flex-1 overflow-hidden rounded-[5px] border-2 border-ink bg-white" aria-label={`${Math.round(Math.min(1, value) * 100)} out of 100`}>
                <span className="block h-full origin-left bg-pine transition-transform duration-300" style={{ transform: `scaleX(${Math.min(1, value)})` }} />
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex gap-2 short:mt-2 desk:mt-6">
          {owned ? (
            <>
              <Key tone="cream" className="flex-1" onClick={() => go('upgrades')}>
                Upgrades
              </Key>
              <Key className="flex-1" onClick={() => go('stages')}>
                Drive it
              </Key>
            </>
          ) : (
            <Key
              silent
              className="flex-1"
              disabled={short > 0}
              onClick={() => {
                if (!buyVehicle(view)) return;
                engine.audio.buy();
                engine.celebrateUpgrade();
              }}
            >
              {short > 0 ? <>{formatInt(short)} coins short</> : <>Buy <Price value={v.price} /></>}
            </Key>
          )}
        </div>
      </Sign>
    </Workshop>
  );
}

export function Upgrades({ go }: { go: Go }) {
  const save = useSave();
  const v = VEHICLES[save.vehicle];
  const levels = save.levels[v.id];
  const none = affordable(save) === 0 && UPGRADE_IDS.some((u) => levels[u] < MAX_LEVEL);

  useEffect(() => {
    engine.setScene({ kind: 'garage', vehicle: save.vehicle });
  }, [save.vehicle]);

  return (
    <Workshop bar={<TopBar title="Upgrades" onBack={() => go('menu')} />}>
      <div className="flex items-center gap-2 tall:justify-between small:w-[230px] small:flex-wrap">
        <p className="hud-plate px-4 py-2 leading-tight">
          <span className="block font-display text-lg whitespace-nowrap tall:text-base">{v.name}</span>
          {none && <span className="text-[15px]">Drive for more coins</span>}
        </p>
        <Key tone="cream" onClick={() => go('garage')}>
          Change
        </Key>
        <Key onClick={() => go('stages')}>Drive</Key>
      </div>

      <Sign className="drop-in shrink-0 px-3.5 py-3 wide:w-[400px] wide:self-center desk:w-[500px] desk:px-6 desk:py-5">
        <ul className="divide-y-2 divide-ink/12">
          {UPGRADE_IDS.map((id) => {
            const u = UPGRADES[id];
            const level = levels[id];
            const max = level >= MAX_LEVEL;
            const cost = upgradeCost(v, id, level);
            return (
              <li key={id} className="flex items-center gap-3 py-1.5 desk:gap-4 desk:py-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-ink text-mustard desk:size-12">
                  <Icon name={id} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-2 leading-tight">
                    <span className="text-[17px] font-bold desk:text-xl">{u.name}</span>
                    <span className="text-[14px] whitespace-nowrap">
                      {!max && <>{describeStat(v, id, level).value} to </>}
                      <span className="font-bold text-pine">
                        {describeStat(v, id, Math.min(MAX_LEVEL, level + 1)).value}
                        {describeStat(v, id, level).unit}
                      </span>
                    </span>
                  </p>
                  <p className="hidden text-[15px] leading-snug desk:block">{u.note}</p>
                  <div className="mt-1 flex gap-[3px] desk:mt-1.5" role="img" aria-label={`Level ${level} of ${MAX_LEVEL}`}>
                    {Array.from({ length: MAX_LEVEL }, (_, i) => (
                      <span key={i} className={cn('h-2.5 flex-1 -skew-x-12 rounded-[2px] border-2 border-ink transition-colors desk:h-3', i < level ? 'bg-tomato' : 'bg-white')} />
                    ))}
                  </div>
                </div>
                <Key
                  silent
                  aria-label={max ? `${u.name} is at its maximum` : `Upgrade ${u.name} for ${cost} coins`}
                  className="min-h-11 w-[98px] px-1 text-[15px] tall:w-[92px] desk:w-[116px]"
                  disabled={max || save.coins < cost}
                  onClick={() => {
                    if (!buyUpgrade(v.id, id)) return engine.audio.denied();
                    engine.audio.upgrade();
                    engine.celebrateUpgrade();
                  }}
                >
                  {max ? 'Max' : <Price value={cost} />}
                </Key>
              </li>
            );
          })}
        </ul>
      </Sign>
    </Workshop>
  );
}
