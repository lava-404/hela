# KINGDOMS: NEON COAST — Technical Prototype Plan

**Status:** First implementation brief  
**Date:** 22 December 2026  
**Target:** Desktop browser, keyboard and mouse  
**Depends on:** `gamedesign.md`, `visual_direction.md`, `SYSTEM_ARCHITECTURE.md`

---

## 1. Purpose

Build a small, browser-playable technical prototype that proves the most important risk areas before producing the city or its final art assets:

1. Babylon.js can render the intended stylized coastal-city look smoothly in a browser.
2. Third-person movement and camera controls feel responsive.
3. The player collides reliably with a simple environment.
4. A basic vehicle can be entered, driven and exited with readable arcade handling.
5. The game can load its scene without blocking the application or causing long freezes.

This is a technology and feel prototype, not the first full game release. Do not build the full city, backend progression, multiplayer or complete mission system yet.

## 2. Prototype experience

The player loads into one compact test block at sunset. The environment contains a short road loop, sidewalks, a small number of stylized buildings, a few palm trees and street lights. The player can walk and run, rotate the camera, approach a parked placeholder car, enter it, drive around the loop, stop and exit.

Use simple original placeholder geometry. The scene should communicate the intended 1980s coastal atmosphere through composition, color, lighting and silhouettes—not expensive high-detail assets.

### Included

- Desktop browser launch screen and a client-only Babylon.js canvas.
- Small procedural test environment with a ground plane, road loop, sidewalks and approximately 8–12 simple buildings.
- One third-person player controller with idle/walk/run movement.
- Mouse-controlled camera with sensible pitch and distance limits.
- Basic collision against ground, buildings and boundaries.
- One placeholder vehicle with enter/exit interaction and arcade driving.
- Minimal HUD showing controls and current mode (on foot / driving).
- Pause/resume and a graphics-quality selector.
- FPS/frame-time and scene statistics available through a development-only overlay.

### Out of scope

- Authentication, Supabase, Prisma, PostgreSQL, Redis or API integration.
- Multiplayer, Colyseus, persistent world state or online saves.
- Missions, factions, territory capture, economy or NPC simulation.
- Final character models, final vehicles, detailed building interiors or a large map.
- Weapons, combat, police systems or copyrighted GTA assets, branding, music or map content.

## 3. Technology and implementation constraints

Follow `SYSTEM_ARCHITECTURE.md` rather than inventing a new stack:

- Next.js, React and TypeScript for the application shell.
- Babylon.js for the 3D runtime.
- Load the game runtime only on the client and only on the game route; do not server-render Babylon.js.
- Keep the Babylon render/update loop independent from React. Do not push per-frame position, rotation or camera changes through React state.
- Keep input, player state, vehicle state, camera and scene objects inside the game runtime.
- Expose only low-frequency UI events to React (for example, entered vehicle, paused, quality preset changed).
- Use original procedural placeholder meshes or lightweight self-created assets. Do not download large asset packs for this prototype.
- Keep the physics implementation behind small player/vehicle movement interfaces. Start with simple kinematic movement and collision. Add a full physics plugin only if the prototype demonstrates a real need; document the bundle, loading and frame-time cost before adopting it.
- Avoid introducing backend services or infrastructure that the prototype does not need.

## 4. Performance is a product requirement

The prototype must be designed and measured for smooth play, not merely made to render once.

### Initial performance targets

Use these as targets to measure and revise based on actual profiling:

| Metric | Initial target |
|---|---:|
| Development reference machine | MacBook Air M3, 16 GB RAM |
| Browser test | Current stable Chrome; also smoke-test Safari if available |
| Reference resolution | 1920 × 1080 |
| Frame rate on reference machine | Aim for stable 60 FPS during normal movement and driving |
| Frame-time budget at 60 FPS | 16.7 ms per frame |
| Playable fallback | 30 FPS or better on a lower graphics preset on a modest integrated-GPU laptop |
| Prototype scene asset transfer | Aim for less than 8 MB compressed, excluding browser/framework code |
| Visible draw calls | Aim for fewer than 150 in the prototype scene |
| Real-time simulated NPCs | Zero required; do not add crowd simulation in this prototype |

Do not claim these targets are met without recording actual measurements. Report browser, resolution, quality preset, scene conditions, average FPS and worst observed frame-time spikes.

### Required performance practices

- Keep the initial scene compact and load only what it needs.
- Use Babylon.js instances or thin instances for repeated static objects such as palms, lamps and repeated building parts.
- Use simple collision meshes separate from visible geometry.
- Avoid per-frame object allocation, repeated array creation and unnecessary garbage collection.
- Avoid React renders in the game loop.
- Keep texture sizes small; do not use 4K textures in the prototype.
- Prefer baked/static visual detail over many real-time lights.
- Use one simple directional light and restrained shadows; avoid expensive screen-space effects.
- Start with bloom, SSAO, motion blur, volumetric fog and reflections disabled. Add only after measuring their cost.
- Cap device pixel ratio or expose a render-scale setting so high-DPI displays do not render unnecessarily many pixels.
- Provide Low / Medium / High quality presets that adjust render scale, shadow quality and optional effects.
- Handle tab visibility, pause and resume without runaway update loops.
- Ensure resize and device-pixel-ratio changes do not create duplicate render loops or leak resources.
- Dispose scene resources correctly when leaving the game route.

## 5. Controls and interaction

Initial keyboard/mouse controls:

| Input | On foot | In vehicle |
|---|---|---|
| W / A / S / D | Move | Accelerate / steer / reverse |
| Shift | Run | — |
| Space | Jump (simple prototype implementation) | Handbrake or omit if not useful |
| Mouse | Rotate camera | Rotate driving camera |
| E | Enter / exit vehicle | Exit vehicle |
| Escape | Pause / release pointer | Pause / release pointer |

The browser should request pointer lock only after an explicit user interaction. Escape must reliably release pointer lock and open or resume the pause menu. Display control hints on screen so the prototype is understandable without documentation.

## 6. Prototype milestones

### Milestone A — Rendering and scene baseline

- Create the Next.js app shell and a dedicated game route.
- Dynamically load the Babylon.js runtime in the browser.
- Render a compact procedural environment with a sunset palette.
- Add resize handling, pause/resume and a development stats overlay.
- Record an initial performance baseline before adding the player.

**Acceptance:** the scene loads, resizes and disposes cleanly; there is one render loop; no console errors; baseline FPS and frame time are recorded.

### Milestone B — Third-person character

- Add a placeholder character with a capsule-like collider.
- Implement walking, running, turning and optional simple jump.
- Add camera follow, mouse look, pitch clamp, camera smoothing and basic wall avoidance.
- Add collisions with the ground, building collision boxes and world boundary.

**Acceptance:** movement is responsive, the player cannot fall through the floor or walk through buildings, the camera does not flip or become trapped in common test positions, and controls recover after pause/resume.

### Milestone C — Vehicle loop

- Add one low-poly placeholder car.
- Implement proximity-based enter/exit interaction.
- Implement simple arcade acceleration, braking, reverse and steering.
- Change camera follow behaviour while driving.
- Prevent the player and vehicle from becoming stuck inside one another or inside the environment.

**Acceptance:** enter, drive, stop and exit works repeatedly; vehicle movement remains controllable at different speeds; camera and input mode switch correctly.

### Milestone D — Performance pass

- Add repeated objects using instancing.
- Measure draw calls, frame time, memory and asset transfer.
- Test Low / Medium / High presets.
- Profile movement, camera collision and vehicle driving.
- Fix obvious frame spikes, resource leaks and unnecessary allocations.

**Acceptance:** measurements are documented; the reference machine meets the 60 FPS target in the normal test scene or the bottleneck and revised target are clearly documented; Low preset remains playable on a modest integrated-GPU laptop where available for testing.

## 7. Required testing checklist

- Launch directly into the game route and via the application shell.
- Refresh the game route.
- Resize the browser and change window/fullscreen dimensions.
- Test with pointer lock accepted, released and denied.
- Press Escape repeatedly while walking and driving.
- Switch between on-foot and vehicle modes repeatedly.
- Drive into the road boundary and building collision boxes.
- Switch quality presets while playing.
- Switch tabs and return to the game.
- Leave the game route and return; verify resources and render loops are not duplicated.
- Test at 1080p and a lower resolution.
- Check browser console for errors and warnings.

## 8. Deliverables

At the end of the prototype, provide:

1. A runnable codebase with clear setup instructions.
2. A working game route containing the test block, player controller and vehicle.
3. A concise controls guide.
4. A performance report with test conditions and measured results.
5. A list of known limitations and recommended next steps.
6. Separate Git commits for each completed milestone; do not push without approval.

Do not proceed to building the full city until the rendering, movement, camera, vehicle and performance acceptance criteria are met.

---

## 9. Implementation brief for the coding agent

Build the technical prototype described in this document, using `gamedesign.md`, `visual_direction.md` and `SYSTEM_ARCHITECTURE.md` as the source of truth. First inspect the existing repository and preserve any working structure. Do not rewrite unrelated code or add backend infrastructure. Implement Milestones A–D in order, committing each completed milestone separately. Run the available checks and record actual performance measurements. If a target cannot be met, explain the measured bottleneck and propose the smallest corrective change rather than hiding the result or silently lowering the target.
