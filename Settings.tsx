import { useEffect, useState } from 'react';
import { engine } from '../game/engine';
import { resetSave, update, useSave, type Quality } from '../store/save';
import { cn } from '../utils/cn';
import { Icon, Key, Range, Sign, Toggle } from './kit';
import type { Go } from './nav';

export function SoundControls() {
  const { settings: s } = useSave();
  const set = (music: number, sfx: number) => {
    engine.audio.unlock();
    engine.audio.setVolume(music, sfx);
    update((d) => {
      d.settings.music = music;
      d.settings.sfx = sfx;
    });
  };
  return (
    <div>
      <Range label="Music" icon="music" value={s.music} onChange={(v) => set(v, s.sfx)} />
      <Range
        label="Sound"
        icon="sound"
        value={s.sfx}
        onChange={(v) => {
          set(s.music, v);
          engine.audio.tick();
        }}
      />
    </div>
  );
}

const QUALITY: { id: Quality; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'Sharp' },
  { id: 'low', label: 'Fast' },
];

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/** Fullscreen, turned sideways where the browser allows it. */
export async function goFullscreen() {
  try {
    if (document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Lockable).lock?.('landscape');
  } catch {
    // Not supported here (iPhone Safari, most desktops). Nothing else depends on it.
  }
}

function Reset() {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-[15px] font-semibold text-tomato underline decoration-2 underline-offset-4">
        Erase all progress
      </button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="flex-1 basis-40 text-[15px] leading-snug">This removes your coins, cars, upgrades and records.</p>
      <Key tone="cream" className="min-h-11 px-3 text-sm" onClick={() => setAsking(false)}>
        Keep them
      </Key>
      <Key
        tone="tomato"
        className="min-h-11 px-3 text-sm"
        onClick={() => {
          resetSave();
          setAsking(false);
        }}
      >
        Erase
      </Key>
    </div>
  );
}

export function Settings({ go }: { go: Go }) {
  const { settings: s, stage } = useSave();
  const fullscreen = typeof document !== 'undefined' && document.fullscreenEnabled;

  useEffect(() => {
    if (engine.session?.mode !== 'demo') engine.setScene({ kind: 'demo', stage, layout: 'menu' });
    const onKey = (e: KeyboardEvent) => e.code === 'Escape' && go('menu');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, stage]);

  return (
    <div className="absolute inset-0 grid place-items-center bg-ink/45 p-3">
      <Sign className="drop-in flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[480px] flex-col p-1.5 wide:max-w-[720px]">
        <div className="flex items-center justify-between px-5 pt-3">
          <h1 className="font-display text-2xl">Settings</h1>
          <Key className="min-h-11" onClick={() => go('menu')}>
            Done
          </Key>
        </div>
        <div className="scroller grid min-h-0 gap-x-10 gap-y-1 px-5 pt-2 pb-4 wide:grid-cols-2">
          <div>
            <SoundControls />
            <Toggle label="Vibration" on={s.vibrate} onChange={(v) => update((d) => void (d.settings.vibrate = v))} />
            <Toggle label="Show pedals" on={s.pedals} onChange={(v) => update((d) => void (d.settings.pedals = v))} />
          </div>
          <div className="space-y-2">
            <fieldset>
              <legend className="text-[17px] font-medium">Graphics</legend>
              <div className="mt-1 flex overflow-hidden rounded-xl border-3 border-ink">
                {QUALITY.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    aria-pressed={s.quality === q.id}
                    onClick={() => {
                      engine.audio.click();
                      update((d) => void (d.settings.quality = q.id));
                      engine.fit();
                    }}
                    className={cn('min-h-11 flex-1 border-ink text-[17px] font-semibold not-first:border-l-3', s.quality === q.id ? 'bg-mustard' : 'bg-white')}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </fieldset>
            {fullscreen && (
              <Key tone="cream" className="w-full" onClick={() => void goFullscreen()}>
                <Icon name="expand" className="size-5" /> Full screen
              </Key>
            )}
            <p className="text-[15px] leading-relaxed">
              Keyboard: <kbd className="rounded-md bg-ink px-1.5 font-sans text-cream">→</kbd> or <kbd className="rounded-md bg-ink px-1.5 font-sans text-cream">D</kbd> for gas,{' '}
              <kbd className="rounded-md bg-ink px-1.5 font-sans text-cream">←</kbd> or <kbd className="rounded-md bg-ink px-1.5 font-sans text-cream">A</kbd> for brake,{' '}
              <kbd className="rounded-md bg-ink px-1.5 font-sans text-cream">P</kbd> to pause.
            </p>
            <Reset />
          </div>
        </div>
      </Sign>
    </div>
  );
}
