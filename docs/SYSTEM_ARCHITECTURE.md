# KINGDOMS: NEON COAST — System Architecture

**Document:** `SYSTEM_ARCHITECTURE.md`  
**Status:** Proposed architecture baseline  
**Date:** 22 December 2026  
**Target:** Desktop browser first  
**Related documents:** `gamedesign.md`, `visual_direction.md`

---

## 1. Architecture goals

The architecture must support a compact, polished, browser-playable open-world game without introducing infrastructure that the first release does not need.

The priorities are:

1. **Smooth gameplay:** rendering, movement, camera and local physics must not wait on network requests or React rendering.
2. **Fast initial load:** load the game shell and the first playable area first; stream optional assets and future areas when needed.
3. **Clear ownership of state:** the browser owns moment-to-moment presentation; the backend owns accounts, saved progression, mission rewards and persistent territory state.
4. **Single-player first:** prove the core game loop and save system before building multiplayer infrastructure.
5. **Modular, understandable code:** start with a small number of deployable services. Do not split the application into microservices prematurely.
6. **Room to grow:** allow a future authoritative multiplayer server without forcing that complexity into the first playable release.

The first release is not intended to simulate a massive city or hundreds of players. It proves one compact district, one character, one vehicle, a complete mission and a persistent district-influence mechanic.

## 2. High-level system

The first release has three primary parts:

- **Web game client:** Next.js application with a Babylon.js 3D game scene, player controls, HUD, menus and asset loading.
- **Game API:** Node.js and Express API for authentication, player saves, missions, rewards, faction relationships and district influence.
- **PostgreSQL database:** persistent player and world progression data, accessed by the API through Prisma.

Redis, background workers and a dedicated multiplayer server are optional later additions. They should only be introduced when a real workload requires them.

```text
                          PLAYER
                            |
                            v
               NEXT.JS WEB APPLICATION
          React UI / HUD / Menus / Settings
                            |
                 Babylon.js game runtime
        Camera / Input / Scene / Local Physics
                            |
              HTTPS API requests (commands)
                            |
                            v
                    EXPRESS API
       Auth validation / Rules / Save operations
                            |
                         Prisma
                            |
                            v
                    POSTGRESQL
       Player saves / Missions / Factions / Districts

     Static game assets (GLB, textures, audio)
                 served through a CDN
```

The diagram shows the first-release architecture. There is no requirement for a continuously connected game socket in the initial single-player experience.

## 3. Frontend and game runtime

### 3.1 Application shell

Use **Next.js, React and TypeScript** for the application shell:

- Landing, login and account screens.
- Game launch and loading screen.
- HUD, mission prompts, pause menu and settings.
- District overview, progression and player profile screens.
- Error, reconnect and save-status feedback.

The 3D game should live in a client-only game module. Do not attempt to render the 3D engine on the Next.js server. Load the game runtime only when the player enters the game, rather than loading the engine on every marketing or account page.

### 3.2 3D engine

Use **Babylon.js** for the browser game runtime, subject to a small performance prototype before large-scale asset production.

Babylon.js owns:
- The render loop and scene graph.
- Player and vehicle visual representation.
- Camera movement and collision handling.
- Environment, materials, lighting and effects.
- Asset loading, instancing and level-of-detail behaviour.
- Local gameplay presentation and interaction feedback.

Use WebGL 2 as the dependable baseline. Evaluate WebGPU as an optional renderer only after testing browser support and fallbacks on the target devices. A player should not be blocked from starting the game because their browser lacks an optional graphics feature.

### 3.3 React and the game loop

Keep React out of the per-frame path.

- Babylon.js runs the render/update loop.
- Player position, velocity, camera transforms and other high-frequency runtime values remain inside the game runtime.
- React displays slower-changing application state such as mission text, cash, menus, settings and save status.
- Publish UI updates at meaningful events or at a deliberately limited rate, not on every animation frame.
- Keep the game canvas mounted while opening lightweight overlays where possible; avoid unnecessary scene destruction and recreation.

This separation prevents React re-rendering from becoming a source of frame drops.

### 3.4 Physics and controls

The first prototype should validate the selected Babylon.js physics integration before the project commits to a full vehicle system. Evaluate the Havok plugin or another supported Babylon.js physics option against the actual needs of the prototype.

For the first playable slice:
- Use a simple capsule-like player collider and simplified environment collision meshes.
- Use arcade-style vehicle handling rather than realistic simulation.
- Keep physics enabled only for the player, active vehicle and objects that need it.
- Use fixed or controlled simulation steps where appropriate; render independently from simulation timing.
- Keep collision geometry separate from detailed visual meshes.
- Support keyboard and mouse first; add controller support after the main controls are reliable.

The physics engine is an implementation detail behind a small movement/vehicle interface. This keeps the game code from depending on one physics library everywhere.

## 4. Backend architecture

### 4.1 API service

Use **Node.js, TypeScript and Express** for a modular game API. Start as a modular monolith rather than several microservices.

The API is responsible for:
- Verifying user identity and session tokens.
- Loading and saving player progression.
- Starting and completing missions.
- Applying rewards and progression rules.
- Updating faction standing and district influence.
- Returning world and district metadata.
- Validating player commands and protecting persistent state.

Organize the code by domain (players, missions, factions, districts, saves) rather than placing all business rules directly in route handlers.

### 4.2 Authentication

Use **Supabase Auth** for account creation, login and session management unless a later product decision changes this.

- The browser obtains and maintains the user's session through the supported Supabase client flow.
- The API verifies the access token on protected routes.
- The Supabase service-role key and database credentials remain server-side only.
- Every database query that touches player-owned data must be scoped to the authenticated user.
- Never trust a `userId` supplied in a request body as proof of identity.

If database Row Level Security is enabled, configure and test it as an additional protection layer. Do not assume RLS is automatically applied to Prisma connections without explicitly establishing the user's database context.

### 4.3 Database

Use **Supabase PostgreSQL with Prisma** for persistent application data.

The initial data model should stay small:

| Domain | Initial records |
|---|---|
| Player | Player profile linked to the auth user, progression summary and save version |
| Save | Player's current checkpoint and essential progression state |
| Mission | Mission definitions and version identifiers |
| Mission progress | Available, active and completed mission state per player |
| Economy | Player cash and recorded reward transactions |
| Faction | Faction definitions and player relationships |
| District | District definitions and current control metadata |
| Influence | Player/faction influence values and district control state |
| Event log | Important progression events used for auditing and recovery |

Keep mission definitions and static world content in version-controlled content files initially; the database stores player-specific progress and mutable world state. Move content into database-managed authoring only if the game needs live editing tools.

Use transactions when a mission completion changes multiple records (for example, mission progress, cash, influence and an event record). Add unique constraints and idempotency keys so a duplicated completion request cannot pay the same reward twice.

Do not add PostGIS solely because the game has districts. The first version can use authored district IDs and simple bounds/metadata. Add PostGIS if later gameplay needs spatial queries such as proximity, point-in-polygon or user-generated geographic locations.

### 4.4 Save model

The server stores progression, not every rendered frame.

Persist at meaningful checkpoints:
- Mission accepted, completed or abandoned.
- Reward and influence changes.
- Important player unlocks.
- Property or vehicle ownership changes when those systems are introduced.
- Explicit save/checkpoint events.

Do not send continuous player coordinates to the API during ordinary single-player movement. Keep temporary movement state in the client. The first version can save a safe spawn/checkpoint location and essential progression. Add autosave with debouncing and a visible save status.

A save should have a schema/version field so future game updates can migrate old player state safely.

## 5. Gameplay state ownership

Clearly separate state by lifetime and authority.

| State | Owner in first release | Persistence |
|---|---|---|
| Frame transforms, camera and input | Browser game runtime | Not persisted per frame |
| Current local physics state | Browser game runtime | Checkpoint only when needed |
| HUD visibility and open menu | React application | Not persisted unless a setting |
| Mission definitions | Versioned game content | Source-controlled |
| Mission completion and rewards | API | PostgreSQL |
| Player cash and unlocks | API | PostgreSQL |
| Faction relationships | API | PostgreSQL |
| District influence/control | API | PostgreSQL |
| Graphics and input preferences | Browser/local profile | Local storage or profile settings |

The client can predict and display immediate feedback, but the API must validate and commit persistent outcomes. Never accept a client-provided cash total or arbitrary influence amount as authoritative.

## 6. Main data flows

### 6.1 Starting a game session

1. Player signs in through Supabase Auth.
2. Next.js loads the game route and dynamically imports the Babylon.js runtime.
3. The client calls the API for the player's profile, save version, district metadata and available mission state.
4. The asset loader requests only the first district's required scene assets.
5. The game enters a playable state when the essential scene, player controller and input are ready.
6. Optional scenery, audio and distant assets load without blocking the initial playable state.

### 6.2 Completing a mission

1. The local game detects that the player has met the mission's completion conditions.
2. The client sends a mission-completion command with the mission ID, expected state/version and an idempotency key.
3. The API verifies ownership, mission state and allowed completion transition.
4. The API calculates the reward and influence server-side.
5. A database transaction records completion, rewards, influence changes and the progression event.
6. The API returns the committed result.
7. The client updates the HUD and district presentation from the authoritative response.

A repeated request with the same idempotency key must return the previous result rather than applying rewards twice.

### 6.3 Loading the world

- Store static scene assets as versioned files, not database blobs.
- Serve optimized assets through object storage and a CDN.
- Load the compact first playable area before optional content.
- Organize the environment into cells/sections that can be loaded and unloaded as the player moves.
- Keep a small transition/loading state for cell changes; do not freeze the full page while distant scenery loads.

## 7. Asset pipeline and delivery

Use **Blender** for original modelling and export browser-ready **glTF/GLB** assets.

Recommended pipeline:
1. Model and validate scale in Blender.
2. Remove hidden or unused geometry and materials.
3. Create simplified collision meshes.
4. Generate LODs for assets that appear at multiple distances.
5. Compress meshes and textures using formats supported by the chosen runtime/browser path.
6. Validate the exported asset in the actual browser scene.
7. Record source, licence, version and file size in an asset manifest.
8. Upload immutable, versioned assets to object storage/CDN.

Do not put large generated build artifacts or uncompressed source art into the application bundle. Keep editable source assets in a separate controlled asset directory or storage workflow; deliver optimized runtime assets to the browser.

## 8. Performance architecture — non-negotiable

The game must remain responsive on ordinary modern laptops. Performance work is continuous and measured.

### 8.1 Loading and memory
- Dynamically load the 3D engine only on the game route.
- Load the initial district and essential gameplay assets first.
- Stream optional assets by district cell and distance.
- Use compressed textures and mesh compression where supported.
- Dispose of assets, observers and GPU resources when cells are unloaded.
- Avoid loading all districts, all NPCs or all vehicle assets into memory at startup.
- Cache immutable versioned assets; avoid repeated downloads during navigation.

### 8.2 Rendering
- Target a 16.7 ms frame budget for 60 FPS on the agreed reference laptop; support a reduced 33.3 ms / 30 FPS mode where necessary.
- Use instancing, shared materials, texture atlases, LOD and culling.
- Limit dynamic lights, shadow casters, transparent materials and post-processing.
- Use scalable render resolution and graphics presets.
- Keep the scene compact and use background silhouettes to imply a larger city.
- Profile actual draw calls, GPU frame time, CPU frame time and memory before setting hard content budgets.

### 8.3 Runtime and network
- Never await an API request inside the render/update loop.
- Use asynchronous loading and clear loading/error states.
- Keep network requests event-driven and bounded; don't poll endpoints every frame.
- Debounce settings and save updates where appropriate.
- Keep gameplay controls responsive while saving in the background.
- Avoid expensive synchronous parsing or procedural work on the main thread. Move suitable preparation tasks to Web Workers only when profiling demonstrates a benefit.

### 8.4 Observability
Track during development:
- Average and percentile frame time.
- CPU and GPU time where browser tools expose it.
- Memory usage and asset count.
- Initial playable load time.
- Cell/asset loading duration and failures.
- API latency and save failures.

Test on at least one integrated-GPU laptop representative of the intended audience, not only the development machine. Performance acceptance criteria from `gamedesign.md` and `visual_direction.md` must be checked in the running browser build.

## 9. Future multiplayer architecture

Multiplayer is explicitly **not required for the first playable release**. Do not build a game server, continuous WebSocket synchronization or real-time shared-world simulation before the single-player loop is fun and stable.

When multiplayer becomes a real product requirement, evaluate a separate **Colyseus** game-server service or a comparable authoritative session server.

Future multiplayer responsibilities:
- Authoritative player and vehicle state for shared sessions.
- Room lifecycle and player presence.
- Input validation and rate limits.
- State snapshots and delta synchronization.
- Server-owned interactions and contested territory events.
- Reconnection and session recovery.

The browser must not be authoritative for competitive multiplayer outcomes. The future server should validate movement/actions and commit persistent rewards through shared domain logic. Keep the current mission, faction and territory rules in reusable server-side modules so they can be called by the API and a later game server without duplicating rules.

Do not use REST polling for per-frame multiplayer state. Use a persistent realtime protocol only when shared gameplay exists.

## 10. Background jobs and Redis

Redis and BullMQ are not mandatory for the first vertical slice. Introduce them only for work that benefits from asynchronous processing, such as:
- Scheduled world events.
- Leaderboard aggregation.
- Cleanup and retention jobs.
- Notifications or email delivery.
- Analytics aggregation or asset processing.

Do not use a job queue for player movement, render frames, physics ticks or immediate local interactions. Those belong in the game runtime or, in future multiplayer, the realtime game server.

If Redis/BullMQ is introduced, jobs must be idempotent, retryable and observable. Persistent progression changes must still be committed transactionally in PostgreSQL.

## 11. Suggested monorepo layout

Keep one Git repository. The exact folder names can evolve, but maintain clear application and shared-code boundaries.

```text
neon-coast/
├── apps/
│   ├── web/                 # Next.js shell and browser game
│   ├── api/                 # Express API
│   ├── worker/              # Optional background jobs, when needed
│   └── game-server/         # Future multiplayer service; not first-release scope
├── packages/
│   ├── game-core/           # Engine-independent gameplay/domain rules
│   ├── contracts/           # Shared request/response schemas and types
│   ├── database/            # Prisma schema, migrations and client setup
│   └── content/             # Versioned mission, faction and district definitions
├── assets/
│   ├── runtime/             # Optimized GLB, textures and audio manifests
│   └── source/              # Optional source-art references; not bundled to clients
├── infra/                   # Docker and local-development configuration
├── docs/                    # GDD, visual direction and architecture documents
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

This is a suggested organization, not a requirement to create empty services or packages. Do not create `worker` or `game-server` applications until they have actual responsibilities. Shared packages should have explicit exports and avoid importing frontend-only or engine-only code into the API.

## 12. Security and reliability

- Validate all API input at the boundary using shared schemas.
- Verify authentication on protected routes and scope every player query to the authenticated account.
- Keep database credentials, Supabase service-role keys and signing secrets on the server only.
- Rate-limit authentication and sensitive progression endpoints.
- Use idempotency keys for mission completion, purchases and other reward-granting commands.
- Use database transactions for multi-record progression updates.
- Do not execute arbitrary user-supplied JavaScript or scripts in the game server.
- Treat all client state as untrusted for rewards, currency, unlocks and faction influence.
- Add structured logs with request IDs and player IDs where appropriate; do not log access tokens or secrets.
- Handle database, API and asset failures without freezing the game loop.

## 13. Testing strategy

### Game client
- Unit tests for engine-independent game rules and state transitions.
- Tests for mission state transitions and client/UI events.
- Browser tests for boot, loading, controls, menus and error states.
- Performance tests for scene loading, frame time and memory on reference hardware.

### API and persistence
- Unit tests for mission rewards, faction standing and territory rules.
- Integration tests for authentication, save/load and mission completion.
- Tests proving duplicate completion requests do not duplicate rewards.
- Tests for user data isolation and invalid state transitions.

### Asset pipeline
- Validate that runtime assets load in the browser.
- Check texture/mesh compression and LOD variants.
- Fail CI for missing asset references or invalid manifest entries.
- Record asset sizes so large regressions are visible in review.

## 14. Deployment model

Deploy independently where it makes operational sense, while keeping one monorepo:

- **Web client:** deploy the Next.js application to a web platform with CDN support.
- **API:** deploy the Express service as a Node.js service or container.
- **Database and authentication:** use Supabase-hosted PostgreSQL and Supabase Auth.
- **Assets:** use object storage with CDN delivery and immutable versioned paths.
- **Redis/workers:** add managed Redis and a worker deployment only when background jobs are introduced.
- **Multiplayer server:** deploy separately only after multiplayer becomes part of the product scope.

Use Docker Compose for reproducible local development where useful. Production secrets must be configured through the deployment platform, not committed to the repository. Maintain separate development, preview and production configuration.

## 15. Implementation milestones

### Milestone 1 — Technical rendering prototype
- Create the Next.js application shell.
- Load Babylon.js only on the game route.
- Render a small greybox street and a third-person placeholder character.
- Implement keyboard/mouse movement and camera control.
- Measure initial load, frame time and memory on reference hardware.

**Exit condition:** the game scene loads reliably and movement remains responsive without API integration.

### Milestone 2 — First environment and vehicle
- Add a compact district blockout.
- Add simple collision geometry.
- Implement one arcade vehicle and enter/exit flow.
- Add a small number of optimized environment assets.
- Validate LOD, culling and loading behaviour.

**Exit condition:** the player can walk and drive through the district at the agreed performance target.

### Milestone 3 — API, identity and persistence
- Add Supabase Auth and Express API.
- Add Prisma schema and Supabase PostgreSQL connection.
- Implement player bootstrap, save/load and checkpoint state.
- Add mission state and idempotent reward handling.

**Exit condition:** player progression survives refresh and re-login without blocking gameplay.

### Milestone 4 — First complete mission and district influence
- Add one mission giver and one complete mission.
- Add reward and faction/influence rules.
- Persist mission completion and district status.
- Show clear feedback in the HUD and district UI.

**Exit condition:** the complete first-release gameplay loop works end-to-end.

### Milestone 5 — Production hardening
- Add automated unit, API and browser tests.
- Profile and optimize the scene on reference hardware.
- Add error handling, save recovery and observability.
- Deploy the web client, API, database and asset pipeline.

**Exit condition:** the public vertical slice is stable, measurable and recoverable from common failures.

### Later — Multiplayer and city expansion
Only after the single-player vertical slice is validated: add a realtime game server, shared rooms, synchronized territory events and additional districts.

## 16. Decisions and items to validate

The following are proposed choices, not assumptions that must be implemented blindly:

| Decision | Current proposal | Validation needed |
|---|---|---|
| Browser 3D engine | Babylon.js | Confirm visual quality, browser compatibility and performance in a small prototype |
| Rendering baseline | WebGL 2; optional WebGPU | Test target browsers and fallback behaviour |
| Physics | Babylon.js physics integration; evaluate Havok | Prototype player collision and arcade vehicle handling |
| Frontend | Next.js, React, TypeScript | Verify game runtime loads client-only and stays separate from React render cycles |
| API | Node.js, Express, TypeScript | Keep domain rules modular and testable |
| Authentication | Supabase Auth | Verify API token validation and account isolation |
| Database | Supabase PostgreSQL + Prisma | Validate migrations, pooling and transaction behaviour |
| Asset format | glTF/GLB | Validate mesh/texture compression and loading in the browser |
| Multiplayer | Deferred; evaluate Colyseus later | Do not implement until shared gameplay is approved |
| Background jobs | Deferred; Redis/BullMQ if needed | Add only for measured asynchronous workloads |

**Architecture north star:** render a compact and beautiful world locally, keep persistent progression authoritative on the backend, load only what the player needs, and introduce distributed infrastructure only when the game genuinely requires it.
