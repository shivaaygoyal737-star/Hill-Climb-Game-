import { useEffect, useRef, useState } from 'react';
import { engine } from './game/engine';
import { getSave } from './store/save';
import { Garage, Upgrades } from './ui/Garage';
import { Menu } from './ui/Menu';
import { useScreen } from './ui/nav';
import { Play } from './ui/Play';
import { Settings } from './ui/Settings';
import { Stages } from './ui/Stages';

const VIEWS = { menu: Menu, stages: Stages, garage: Garage, upgrades: Upgrades, settings: Settings, play: Play };

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [screen, go] = useScreen();
  const [ready, setReady] = useState(false);
  const View = VIEWS[screen];

  useEffect(() => {
    // Some signs are painted on the canvas, so the lettering has to be loaded first.
    const fonts = Promise.all([document.fonts.load('400 20px "Rammetto One"'), document.fonts.load('600 20px "Signika"')]);
    const late = new Promise((r) => setTimeout(r, 1200));
    void Promise.race([fonts, late]).then(() => setReady(true));

    const { music, sfx } = getSave().settings;
    engine.audio.setVolume(music, sfx);
    const unlock = () => engine.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (!ready || !canvas.current) return;
    engine.attach(canvas.current);
    return () => engine.detach();
  }, [ready]);

  return (
    <main className="fixed inset-0 overflow-hidden">
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      {ready && <View go={go} />}
    </main>
  );
}

// Lets automated playtests drive the car. Stripped from production builds.
if (import.meta.env.DEV) void import('./game/sim/bot').then(({ botInput }) => Object.assign(window, { engine, botInput }));
