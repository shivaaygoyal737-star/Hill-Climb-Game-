# Ramshackle

A 2D hill-climbing driving game for browsers and Android. One ram, five vehicles that are barely holding together, eight roads.

Written in TypeScript with React, Tailwind CSS and an HTML canvas. Physics is Box2D, through [Planck.js](https://piqnt.com/planck.js/). All artwork is drawn in code and all sound is synthesised, so there are no image or audio files to manage and the game runs offline.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # writes one self-contained file: dist/index.html
```

## Controls

|               | Keyboard           | Touch                         |
| ------------- | ------------------ | ----------------------------- |
| Gas           | → or D (also ↑, W) | Anywhere on the right half    |
| Brake/reverse | ← or A (also ↓, S) | Anywhere on the left half     |
| Pause         | P or Esc           | Pause button                  |

In the air, gas tips the car back and brake tips it forward. Flips pay out once you have landed them.

## Build the Android APK

The `android/` folder is a complete Android Studio project made with [Capacitor](https://capacitorjs.com/). It is locked to landscape, runs full screen, and supports Android 6 and up (with a WebView of version 111 or newer, which the Play Store keeps up to date).

You need Android Studio, or JDK 21 plus the Android SDK (platform 35).

```bash
npm install
npm run build
npx cap sync android      # copies the build into the Android project

# with Android Studio
npx cap open android      # then Build > Build App Bundle(s) / APK(s) > Build APK(s)

# or from the command line
cd android && ./gradlew assembleDebug
```

A debug APK built this way is already in `release/ramshackle-debug.apk`. New ones are written to `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to a phone, or install it with `adb install`.

For a Play Store release, use Build > Generate Signed App Bundle / APK in Android Studio and create a keystore when it asks. Keep that keystore: every later update must be signed with it. Run `npm run build` and `npx cap sync android` again after any change to the game.

## Where things are

```
src/game/data/       vehicles, stages and upgrades: every number you would want to tune
src/game/sim/        physics, track generation, rules, and the bot driver (no rendering)
src/game/render/     canvas renderer, vehicle and scenery art, backgrounds, particles
src/game/audio.ts    engine, effects and music
src/game/engine.ts   game loop, input, and the link between simulation, picture and sound
src/store/save.ts    saved progress, purchases and run rewards (localStorage)
src/ui/              menus, garage, HUD and result screens
android/             Android project
```

The simulation runs at a fixed 120 steps per second and does not depend on the display, so the game behaves the same on a 60 Hz phone and a 144 Hz monitor. If a device cannot keep up, the graphics setting "Auto" lowers the resolution and effects by itself.
