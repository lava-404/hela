# KINGDOMS: NEON COAST — Game Design Document

**Document:** `gamedesign.md`  
**Status:** Initial concept / design baseline  
**Date:** 22 December 2026  
**Genre:** Third-person open-world action, driving and territory strategy  
**Target platform:** Desktop web browser first  
**Working title:** KINGDOMS: NEON COAST

---

## 1. High concept

**KINGDOMS: NEON COAST** is a browser-playable, third-person open-world game set in an original fictional coastal city inspired by the colour, energy and atmosphere of 1980s Miami. Players explore on foot and by car, meet characters, complete missions, earn money and influence, build relationships with factions, and compete to control city districts.

The game combines the immediate fantasy of exploring and driving through a vibrant city with a persistent territory-control layer: the player's decisions change who has influence in each district, which businesses thrive, and how the city responds.

The intended feel is an expressive, colourful, stylized open world—not a photorealistic simulation. The project takes broad inspiration from the era and genre, but all locations, characters, stories, vehicles, logos, music and other assets must be original or properly licensed. It must not reproduce GTA maps, characters, missions, branding, music or proprietary assets.

## 2. Product vision and design pillars

The game should be memorable because it delivers four things well:

1. **A city worth exploring:** compact, characterful streets with recognisable landmarks, useful shortcuts and places that invite discovery.
2. **Immediate movement and driving:** responsive third-person controls and approachable arcade-style vehicles.
3. **Meaningful progression:** missions provide money, reputation, relationships and access to new opportunities.
4. **A changing city:** district influence and faction control evolve in response to player actions and selected world events.

### Non-negotiable product constraint: lightweight performance

The game must feel responsive and load quickly on ordinary modern laptops. Visual ambition must never come at the cost of a smooth playable experience. Prefer a compact, carefully art-directed world over a huge, expensive one. Performance is a design requirement, not a final optimization task.

Design implications:
- Use stylized, optimized geometry and restrained material complexity rather than photorealistic assets.
- Build a compact playable district first; expand the world in streamed sections only when needed.
- Populate the city with purposeful NPCs, not hundreds of fully simulated agents.
- Use level-of-detail models, instancing, frustum/distance culling, texture atlases and compressed assets where appropriate.
- Bake or precompute lighting where it preserves the intended look; limit expensive real-time shadows, reflections and post-processing.
- Keep physics active only for objects that need it; use simplified collision geometry and arcade vehicle handling.
- Load optional content on demand and avoid blocking the main gameplay thread with large operations.
- Provide graphics-quality settings and a reduced-effects mode.

**Initial performance goals:** target a stable 60 FPS at 1080p on a capable everyday laptop, with a 30 FPS fallback target on lower-powered supported devices. These are goals to validate on representative hardware, not guarantees. The game should show a useful loading state, avoid long main-thread stalls, and recover gracefully from asset or network failures.

## 3. Setting and world

The game takes place in **Neon Coast**, a fictional coastal metropolis with art-deco buildings, palm-lined roads, marinas, hotels, neighbourhood businesses, industrial docks and lively nightlife. The city has a bright daytime identity and a distinct neon-lit night identity.

The full concept contains four districts. They are world-design targets, not a requirement for the first release:

| District | Identity | Gameplay opportunities |
|---|---|---|
| **Vice Shores** | Beachfront hotels, promenades and marinas | Social missions, tourism businesses, races and property opportunities |
| **Neon District** | Dense downtown streets, clubs and commercial towers | Faction contacts, nightlife missions, fast routes and high-value opportunities |
| **Old Harbor** | Docks, warehouses and industrial roads | Delivery missions, vehicle challenges and logistics businesses |
| **Sunset Heights** | Residential streets, local shops and hillside homes | Community missions, property progression and neighbourhood influence |

Districts should feel distinct through layout, architecture, lighting, sound and activity—not merely different colours on a map. The first playable release will contain **one polished district**, with the others represented in the design as future expansion areas.

## 4. Player fantasy and progression

The player arrives in Neon Coast with limited money, no territory and few useful contacts. They build a life in the city by completing work, discovering opportunities, choosing allies and investing in businesses or properties.

Progression has four connected tracks:

- **Cash:** earned through missions, activities and businesses; spent on vehicles, upgrades, properties and services.
- **Reputation:** reflects the player's standing with the city and unlocks contacts, missions and opportunities.
- **Faction relationships:** improve or worsen based on choices and actions; they influence access, support and hostility.
- **District influence:** measures the player's faction's standing in each district and contributes to control changes.

Progress should unlock options rather than simply inflate numbers. A new vehicle, contact, property or district opportunity should change what the player can do.

## 5. Core gameplay loop

1. **Explore:** move through the city, discover locations, meet NPCs and find activities.
2. **Choose an opportunity:** accept a story mission, side job, race, delivery, favour or faction task.
3. **Play:** travel to the objective, interact with characters or objects, and complete a clear gameplay challenge.
4. **Receive consequences:** earn rewards, alter relationships, unlock content or affect district influence.
5. **Invest and prepare:** purchase an upgrade, improve a vehicle, access a property or choose the next opportunity.
6. **See the city respond:** faction activity, business access and district status reflect the player's progress.

The player should always have a clear next action without being forced into a linear mission sequence.

## 6. Main gameplay systems

### 6.1 On-foot movement

The player can walk, run, turn, jump where level design permits, interact with designated objects and speak with nearby characters. Movement should feel responsive and predictable. The first release does not require advanced parkour, swimming or complex melee systems.

### 6.2 Vehicles and driving

Vehicles are enterable and drivable, with a simple enter/exit interaction and camera behaviour that supports both driving and walking. Driving should be arcade-oriented: readable steering, forgiving handling, clear braking and satisfying acceleration. Vehicle variety can come later; the first release needs one well-tuned vehicle.

### 6.3 Missions and activities

Mission types include:
- **Story missions:** introduce the city, key characters and faction conflict.
- **Side jobs:** deliveries, errands, timed challenges and other repeatable activities.
- **Races and driving challenges:** test route knowledge and vehicle control.
- **Faction missions:** build relationships and influence.
- **Discovery activities:** optional landmarks, collectibles or local events.

Every mission must communicate its objective, destination, completion condition and reward. The first release needs a short introductory sequence and at least one complete mission that demonstrates the full loop.

### 6.4 NPCs and interactions

NPCs provide atmosphere and purposeful interaction. Initial NPC behaviours should be simple and bounded: idle, walk along a short route, react to nearby player presence, offer dialogue or provide a mission. Named characters can have authored schedules or states; background crowds should use inexpensive, limited behaviours.

NPC density is governed by performance budgets and camera distance. The city should feel active through sound, lighting, traffic and a small number of meaningful characters—not through expensive simulation everywhere.

### 6.5 Factions and territory

Factions compete for influence in each district. The player can build a relationship with a faction or establish their own as progression develops. Territory is represented as district-level control and influence, not a requirement to simulate every building individually.

For the first release:
- One district has a clear starting controller and a visible influence meter.
- A mission or activity can increase or decrease influence.
- The district's status visibly changes when a threshold is reached.
- The player can inspect control, influence and relevant opportunities from the map or district interface.

Later releases may add multiple factions, contested locations, businesses that generate income, temporary events and more complex control rules. Territory changes must be understandable and earned; avoid opaque background calculations.

### 6.6 Economy, properties and businesses

Money is a progression resource. The first release uses a small, legible economy with mission rewards and a limited number of purchases. Properties and businesses are future progression systems; they should not be added until the core mission and territory loops are enjoyable. Avoid unnecessary realism such as complex taxes, inventories or market simulation.

## 7. Player interface

The game interface should remain unobtrusive and readable:
- A compact objective indicator with the current mission step.
- A minimal map or navigation aid when relevant.
- Contextual interaction prompts near usable objects and NPCs.
- Clear cash, reputation and district-influence feedback when values change.
- A pause/menu screen for settings, controls and returning to play.
- A district overview for faction and territory status.

Menus should open quickly, work with keyboard and mouse, and avoid hiding the playable world unnecessarily. HUD elements should scale to common desktop resolutions.

## 8. Camera, controls and accessibility

**Initial control target:** keyboard and mouse on desktop. Controller support is desirable, but may follow after the keyboard/mouse experience is stable.

The camera is third-person, positioned behind the player and adjusted for movement and driving. It should avoid severe clipping into walls and buildings and should not create disorienting motion.

Provide remappable or clearly configurable controls where practical, adjustable mouse sensitivity, camera sensitivity, volume controls and graphics presets. Include options to reduce motion, camera shake, bloom and other effects. Important objectives must not rely on colour alone.

## 9. Audio and atmosphere

Use original or properly licensed music and sound effects. The soundscape should establish the coastal city identity through ambient traffic, ocean/wind ambience, neighbourhood sound, vehicle audio and distinct district cues. Music should support the mood without requiring a large streaming soundtrack in the first release.

## 10. First playable release: scope and acceptance criteria

The first release is a **vertical slice**, not the entire open world. It should prove that the game is fun, technically feasible and performant.

### Included
- One compact, polished district with a connected road layout.
- One playable character and third-person camera.
- Responsive walk/run controls and basic interactions.
- One enterable, drivable vehicle.
- A small set of buildings and landmarks with optimized assets.
- A few purposeful NPCs and one mission-giving character.
- One complete mission with objective, completion state and reward.
- Basic player progression and save/load for essential progress.
- One faction relationship and one district-influence mechanic.
- A simple map/objective UI, pause menu and graphics settings.
- Loading, error and reconnect states where online services are used.

### Acceptance criteria
The vertical slice is considered successful when:
1. A new player can load into the district and understand how to move and interact.
2. The player can walk around, enter the vehicle, drive and exit without control soft-locks.
3. The player can accept and complete the introductory mission.
4. Mission rewards and district influence update correctly and persist after reloading.
5. The player can see the district's current influence/control state.
6. The game remains responsive during normal exploration and driving on the agreed reference hardware.
7. No single asset or optional feature causes an unacceptable loading stall; loading progress and failures are handled clearly.

## 11. Explicitly out of scope for the first release

- A city as large or detailed as a commercial AAA open-world game.
- Large-scale real-time multiplayer or hundreds of simultaneous players.
- Full interiors for every building.
- Complex police, combat, wanted-level or weapon systems.
- Deep traffic simulation or fully simulated crowds.
- A large cinematic storyline with dozens of missions.
- Mobile-first gameplay.
- Player-generated executable content or unrestricted mod scripting.

These may be considered later only if they support the core game and can be delivered without compromising performance, safety or scope.

## 12. Design risks and guardrails

| Risk | Guardrail |
|---|---|
| Scope grows into an unfinishable AAA clone | Build one polished district and one complete mission first |
| Graphics cause lag or long loads | Stylized assets, budgets, LOD, culling, compression and profiling from the prototype stage |
| Driving feels poor | Tune one vehicle before adding a fleet |
| The city feels empty | Use authored landmarks, ambient audio and purposeful NPCs before increasing crowd size |
| Territory mechanics feel disconnected | Tie influence changes to visible missions and player choices |
| Online features add complexity too early | Prove the single-player loop and persistence before shared-world multiplayer |
| IP or licensing problems | Use original names, designs, story, music and properly licensed assets |

## 13. Product principles for every future decision

1. **Playable before expansive:** a small, finished experience is better than a huge empty map.
2. **Performance before spectacle:** every visual and simulation feature must justify its runtime cost.
3. **Clarity before complexity:** missions, controls, rewards and territory changes must be easy to understand.
4. **Consequences before grind:** player actions should create visible changes in the world.
5. **Original identity:** take inspiration from a genre and era, but create a distinct city, story and visual language.

---

## 14. Decisions intentionally left open

These decisions should be resolved in the visual-direction and system-architecture documents, then validated with a playable prototype:
- Final rendering engine and physics implementation.
- Exact art style and asset budgets.
- Whether the first release is fully single-player or includes limited online presence.
- Final city geography and district boundaries.
- Final factions, central characters and story arc.
- Save model, online requirements and deployment constraints.

**North star:** make a compact, beautiful, responsive coastal open-world game where exploring, driving, completing missions and changing district control are all parts of one coherent experience.
