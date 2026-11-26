# FORCE & MOTION 3D: THE GREAT ESCAPE

*Understand the Science. Outsmart the Monster. Escape!*
*Pahami Sainsnya. Kalahkan Akal Monsternya. Kabur!*

A bilingual (English / Bahasa Indonesia) third-person 3D cartoon horror-adventure game about force and motion. It is written for Grade 4 students (ages 9–10) and runs in the browser with Three.js. It is a fully static site: no server, no build step, no database. It runs on GitHub Pages as is.

The player is trapped in **Motion Park**, an abandoned amusement park. To escape, they must explore four areas, do hands-on physics experiments, solve physics puzzles, collect science tokens, and outsmart monsters that chase them.

---

## How to play

| Action | Keyboard & mouse | Touch screen |
|---|---|---|
| Move | W A S D / arrow keys | Left joystick |
| Look around | Mouse (click the game to lock the mouse; dragging also works); wheel to zoom | Drag on the right side |
| Jump | Space | JUMP |
| Run (uses stamina; monsters hear it) | Shift | RUN (toggle) |
| Interact / grab / hide | E (or Enter) | ✋ |
| Science Journal | J | 📘 |
| Flashlight on/off | F | – |
| Switch language | L, or Settings / Pause menu | Settings |
| Pause | Esc / P | ⏸ |

**Monster eyes:** yellow = patrolling, orange = suspicious, red = chasing. Monsters cannot enter the cyan light of a **Science Lantern**. Experiments take place inside these lanterns.

---

## Levels and learning goals

| Level | Area | Science | Gameplay challenges | Monster |
|---|---|---|---|---|
| 1 | The Haunted Playground | Push & pull; effects of force (start, speed up, stop, change direction, change shape) | Interactive tutorial · notebook · **Force Lab** (ball + clay) · push a heavy box to a platform · pull a lever · push/pull a cart out of the exit path · an icy slide that is too slippery to climb | The Playground Creeper |
| 2 | The Slippery Forest | Friction; smooth vs rough surfaces; fair testing; everyday friction | **Friction Lanes**: same block, same spring launch on ice/grass/mud, with measured slide distances · **Bicycle brakes** · walk across a frozen pond · climb a cliff (the icy slope slides you back, the rough rocky path grips) | The Shadow Stalker (hears running feet) |
| 3 | The Mystery Motion Factory | Speed (distance in the same time); **mass**; direction of motion; gravity and air resistance; **simple machines** | **Speed Race** with 2-second flags · **Mass Race** (same push, loaded vs empty cart) · **Loading Dock**: a crate too heavy to lift up a step must be pushed up a ramp (inclined plane) · rotate deflectors to redirect a rolling ball · **Drop Tower** (iron vs rubber ball of the same size; flat vs crumpled paper) · push a bucket cart, then release a ball down a ramp to lift the exit shutter · conveyor belts | The Factory Giant |
| 4 | The Final Escape: Monster's Arena | Integration | C1: pushing jams the block, so pull it · C2: choose the landing surface so a sliding crate stops on the plate · C3: redirect a big ball twice · C4: use gravity and a chute · C5: a 60-second timed escape over moving platforms while chased | The Motion Master |

Experiments use a **predict → test → explain** cycle. Before the Force Lab, Friction Lanes, Speed/Mass Race and Drop Tower, the player must commit to a prediction, which unlocks the experiment buttons; the game then reports whether the prediction matched the result. Success and failure are shown in the world: sparkles, rings and ✔/✖ labels, measured distances that float above sliding blocks, and dust where rough surfaces cause friction.

After each experiment the game shows a short explanation in simple language and a comprehension check. The questions test understanding and application, not memorisation. A wrong answer gives a hint and the player can try again. The science follows these points:
- Rough surfaces produce *more* friction than smooth ones *under the same conditions*.
- Objects of the same size and shape fall at nearly the same rate even if one is heavier. A flat paper falls slowly because of **air resistance**, not because it is light. The game shows this with flat paper vs crumpled paper.
- Speed is compared as the distance travelled in the same time.

---

## Features

- **3D engine:** Three.js r170 (vendored locally in `js/lib/`), PBR materials, fog, moonlight shadows, neon signs, flashlight spotlight, particles, procedural canvas textures, instanced trees and fences.
- **Character creator:** a 3D room with live preview, drag to rotate, idle animation, and an automatic close-up of the head on the Hair and Extras tabs. Options: boy/girl, 6 skin tones, 9 hairstyles (boys: short, side part, spiky, curly, medium; girls: long, ponytail, pigtails, bun, medium, curly, short), all modelled as shells on the scalp that never cover the face, 8 hair colours, 4 outfits, 8 outfit colours, glasses/backpack/cap/flashlight and 6 accessory colours. A "Surprise me" button randomises everything. The choice is saved and used in every level.
- **Monster AI:** a finite-state machine with PATROL → SUSPICIOUS → CHASE → SEARCH → RETURN. It uses vision cones with line-of-sight checks against walls, distance checks, and hearing (running and landing make noise). Monsters navigate with A* on a grid, so they never pass through walls. When the player hides, a monster searches around the *last known* position and never "knows" the hiding spot. Stuck monsters change plans after 2.5 s without progress. **Hiding is meaningful:** if a monster *watches* you hide (or you hide right under its nose), it walks to that spot and pulls you out, so you must break line of sight first. **Noise distractions:** crashes (balls, falling boxes), levers and doors make monsters investigate, and a yellow/red ring around the player shows how far their footsteps can be heard. Monsters tire after 10 s of chasing, and you get 3 s of safety after every respawn. A HUD badge shows *Hidden / Heard something / Seen!*. Chases trigger a warning sound, chase music, a red vignette, camera shake and an FOV boost.
- **Hiding:** lockers, bushes, big boxes and tables, each with its own peeking camera and screen overlay. A heartbeat plays when a monster is near.
- **Caught:** a short cartoon "BOO!" (set to Full, Gentle or Off in Settings), then a respawn at the latest checkpoint. There is no gore or violence.
- **Physics:** the player can push and pull boxes and carts, kick rolling balls, and use surfaces with different friction coefficients. The game also has gravity on ramps (rolling balls get 5/7·g·sinθ), bounces, conveyors and moving platforms.
- **Science Journal:** bilingual vocabulary (14 terms, unlocked by playing), the notebook story, completed experiments with explanations, recorded observations (including measured values), tokens, and 10 badges.
- **Full bilingual system:** all text is centralised in `localization.js` and `scienceContent.js`. The language can be switched at any time without restarting, and 3D signs redraw in the new language.
- **Saving:** localStorage keeps the language, character, settings, progress and unlocked levels, collected tokens, journal and badges.
- **Audio:** every sound is made by the Web Audio API (ambience for each area, footsteps for each surface, monster footsteps and breathing, chase music, success, jumpscare and victory sounds). There are volume sliders, a mute option and a "scary sounds" toggle.
- **Mobile:** virtual joystick, buttons and drag-to-look. Graphics quality is set to Low by default on phones.

---

## Project structure

```
science-force-motion/
├── index.html
├── README.md
├── css/style.css
├── .nojekyll                    ← serve every file as-is on GitHub Pages
├── js/
│   ├── lib/three.module.js      ← Three.js r170 (local, no CDN needed)
│   ├── effects.js               ← sparkles, dust, rings, floating ✔/✖, noise ring
│   ├── main.js                  ← game state machine & loop logic
│   ├── gameEngine.js            ← renderer, resize, input (keyboard/mouse/touch)
│   ├── localization.js          ← UI strings EN/ID + t(), L(), live switching
│   ├── scienceContent.js        ← story, vocabulary, objectives, quizzes, explanations (EN/ID)
│   ├── storage.js               ← safe localStorage wrapper
│   ├── audioManager.js          ← procedural Web Audio sound & music
│   ├── characterCustomization.js← procedural character + 3D customization room
│   ├── playerController.js      ← movement, stamina, friction, slopes, grabbing, noise
│   ├── cameraController.js      ← third-person camera, collision, hide/fixed/cinematic modes
│   ├── physicsSystem.js         ← world, surfaces, ramps, bodies, friction & gravity
│   ├── monsterAI.js             ← monster models, A* navigation, FSM
│   ├── chaseSystem.js           ← chase music/warnings/vignette, hider badge
│   ├── hidingSystem.js          ← hiding places
│   ├── missionSystem.js         ← objectives, beacon, compass
│   ├── checkpointSystem.js      ← checkpoints & saved progress
│   ├── scienceJournal.js        ← journal data + rendering, badges
│   ├── uiManager.js             ← menus, HUD, modals, quizzes, station panels, jumpscare
│   ├── levelManager.js          ← loads levels, tokens, monsters, nav grid
│   ├── menuScene.js             ← animated 3D menu background
│   └── levels/
│       ├── common.js            ← procedural textures + level-building toolkit
│       ├── props.js             ← boxes, carts, balls, deflectors, consoles
│       ├── level1.js … level4.js
└── assets/ (models/ textures/ audio/ environments/) ← empty: all assets are procedural
```

---

## Run locally

Browsers block ES modules on `file://` pages, so serve the folder with any static server:

```bash
cd science-force-motion
python3 -m http.server 8000
# then open http://localhost:8000
```

Other options are `npx serve .` or the VS Code "Live Server" extension.

## Deploy to GitHub Pages

1. Create a new GitHub repository, for example `force-motion-3d`.
2. Upload the **contents** of `science-force-motion/` (so that `index.html` is at the repository root). From the command line:
   ```bash
   cd science-force-motion
   git init && git add . && git commit -m "Force & Motion 3D"
   git branch -M main
   git remote add origin https://github.com/<your-user>/force-motion-3d.git
   git push -u origin main
   ```
3. On GitHub, open **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, then **main** / **(root)**, and click Save.
4. After a minute the game is live at `https://<your-user>.github.io/force-motion-3d/`.

All paths are relative and Three.js is bundled, so nothing else needs to be configured.

---

## Notes for teachers

- **Gentle by default.** Jumpscares are set to *Gentle* and can be turned *Off*. Scary sounds can be disabled in Settings.
- **Fair-test thinking** is built into the friction experiment: the block, the push and the lane length stay the same, and only the surface changes.
- **Discussion prompts.** The Journal's *Observations* tab records each student's own measured results, for example how far the block slid on each surface or how far each cart went in the 2-second race. These make good prompts for class discussion.
- **Level select** in the main menu replays any unlocked level.

## Known limitations

- **Continue resumes at the start of a level.** "Continue" restarts the level you were on. Tokens, journal entries and badges are kept, but puzzles finished earlier in that level must be done again.
- **Simplified physics.** Boxes and carts do not rotate, and collisions use axis-aligned boxes and circles. The physics is good enough to show the concepts clearly, but it is not a full rigid-body simulation.
- **Procedural assets only.** All models and sounds are made in code; there are no external 3D models or recorded audio.
- **Mouse lock in embedded pages.** Some embedded or sandboxed pages do not allow pointer lock. Click-and-drag to look still works there.
- **Older devices.** Very old phones may run slowly; choose **Low** graphics quality in Settings.
- **Content review.** The Indonesian translations were written for this game. A teacher should still review them before classroom use.
