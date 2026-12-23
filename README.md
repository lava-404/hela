# HELA: Stage 1 prototype
Setup: `npm install`, then `npm run dev` and open http://localhost:3000. Production: `npm run build && npm start`.

Deploy: import the repository in Vercel (Next.js preset, no environment variables).

## Controls
- Desktop: WASD/arrows, Shift run, Space jump/handbrake, E enter/exit, click for mouse look, Esc pause.
- Phone/tablet (landscape): left joystick, right buttons, swipe the scene to look.

## Performance
Not yet measured on a device. Enable stats in the pause menu and record FPS, worst frame and draws per preset.

## Known limitations
Placeholder box art, no shadows, box/circle collision, on-foot player can stand but not jump onto the car, no automated tests. VISUAL_DIRECTION.md was not supplied.

## Stage 1.5
Adds detailed buildings, road markings, palms, lamps, sea, sunset sky, jointed character, spinning wheels, brake lights, synthesised audio and HUD prompts.

Limitations: models are still built from boxes (no imported or skinned models), no real reflections, shadows or distance-based LOD (low preset hides small details), little prop collision feedback, audio not checked by ear. Frame rate has not been measured on real hardware.

## Stage 3
Modular buildings (hotels, Art Deco apartments, shops, club, skyline) generated in `game/world.ts` and merged by material; sunset lighting, shadows and neon glow on Medium/High; animated sea, promenade and a road to it. No new third-party assets.

Headless Chromium with software rendering, 960x540, Medium (the default on desktop): 112 draw calls, 73 MB JS heap, about 2-3 FPS. That FPS says nothing about real GPUs. Not yet measured on a device.

Limitations: flat-shaded geometry without facade textures, no true reflections or distance LOD, static meshes are merged city-wide (no per-building culling).

## Stage 4
"The First Delivery": talk to Rico, get in the car, collect the package, deliver to the promenade, earn $500. E / Use does every interaction. Cash and progress save in the browser; "Reset progress" in the pause menu replays it. Pedestrians and traffic are off on Low, reduced on Medium, full on High.

Headless Chromium, software rendering, 960x540, Medium with life enabled: 276 draw calls (above the prototype's 150 target), 82 MB heap, about 4 FPS. Not measured on real hardware.

Limitations: the run takes about 1-2 minutes; no mission can be failed yet (the state and `fail()` exist); traffic does not brake for pedestrians NPCs; NPCs share one outfit.

## Stage 4.1
Chase camera locked behind the car with a temporary mouse/swipe look; push-out collision so the car cannot wedge; visible package; pickup moved off the road; varied pedestrians, traffic and rooftops.

Tested only in headless Chromium (software rendering): 280 draw calls and about 5 FPS on Medium desktop. Not tested on a real phone or GPU.

## Stage 5
Seven missions from four of five named characters (Rico, Marisol, June, Theo; Dev is a passenger and friend), authored dialogue, four friendship levels, a journal (J or the Journal button) and a rotating direction arrow. Stage 4 saves upgrade in place. Story data lives in `game/story.ts`.

Tested: logic script (save migration, all missions completed by advancing steps, no repeat-chat points) and a headless touch-viewport conversation, accept, journal and abandon flow. Not tested: driving each new route, the time limit, or any real device.

## Stage 6
"The Quiet Deal" (from Vex, after The First Delivery): $600, plus $250 for a head shot; hitting a bystander fails it and costs $150. Right-click or Aim to scope, click or Fire to shoot, wheel or +/- to zoom, R to reload. Nameplates are DOM labels for nearby characters. The save stays at version 2 (no new fields).

Tested in headless Chromium with a touch viewport (body shot, head shot, bystander hit, refresh), plus a logic script completing all 8 missions. Not tested: mouse aiming controls, out-of-ammo, or any real device. Labels are not hidden behind walls.

## Stage 6.1
Guided next-contact waypoint after each mission, city map (Map button or M; three zoom levels, wheel/pinch, Set destination), and a new scope with 2/4/6/8× optical zoom, minimap and pacing target. No save changes.

Tested only in headless Chromium (desktop and phone-size touch viewports). Not tested: pinch, mouse fire/right-click, driving routes, real devices. Known: thin palm trunks can block the camera.

## Stage 7
Coastline Motors, Harbor Outfitters and Pastel Threads on the west side; five cars, three rifles, four optics, ammunition, clothing; all money moves through `game/economy.ts`. $2 per new contact with traffic or a person while driving. Save version 3 (versions 1 and 2 upgrade in place). "Repeat Contract" from Vex gives upgraded rifles a continuing use.

Changes to note: the standard optic is now 2×/4× (6×/8× are upgrades). Jackets are not included. No new hardware testing or performance measurement.
