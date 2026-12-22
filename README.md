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
