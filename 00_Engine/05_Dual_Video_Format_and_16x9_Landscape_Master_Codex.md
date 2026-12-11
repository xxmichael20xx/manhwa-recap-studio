# 🖥️ Dual Video Format, 16:9 Full-Bleed Landscape & Operator Gate Master Codex

> **Universal Standard for Video Formats, Widescreen Prompt Synthesis, Motion Engineering & Operator Selection Gate**  
> **Studio Engine Version:** 1.0.0 (Scale Sovereign)  
> **Venture Directory:** `C:\Users\MIchaelangelo\Documents\My Brand\02_Ventures & Digital Products\Manhwa Recap Studio\`

---

## 🛑 The Mandatory Operator Format Gate (Strict Invariant)
Prior to drafting any script, generating any prompt matrix, or building character assets for ANY new franchise or series, the agent is **STRICTLY FORBIDDEN** from assuming or guessing the video format. The agent MUST explicitly prompt the operator to lock the format tier:
- **Format 1: 9:16 Authentic Webtoon Scroll Strip** (Centered vertical strip with blurred wing backdrop & downward reading glide).
- **Format 2: 16:9 Full-Bleed Landscape Cinematic** (100% edge-to-edge landscape with horizontal sweeping pans & floating system HUDs).

---

## 🎬 Dual-Format Technical Comparison

| Dimension | **Format 1: Authentic Webtoon Strip (9:16)** | **Format 2: Full-Bleed 16:9 Landscape** |
| :--- | :--- | :--- |
| **Canvas Ratio** | 9:16 centered on 1080p canvas with blurred wings. | **100% Full Bleed 16:9 (1920×1080)** with zero sidebars. |
| **Composition** | Tier A (Hero 30%), Tier B (Dual 50%), Tier C (Multi 20%). | **4 Landscape Archetypes:** (1) Wide Battleground, (2) System HUD Window, (3) Kinetic Dash/Parry, (4) Vast Establishing. |
| **Motion FX** | Downward vertical reading scroll glides. | **Horizontal sweeping pans** (left $\leftrightarrow$ right), dynamic hero zoom ($1.05\times$), and diagonal sweeps. |
| **Prompt Syntax** | `Vertical 9:16`, `Dual-panel manhwa comic strip`. | `16:9 horizontal landscape aspect ratio`, `cinematic wide-angle manhwa composition`, `panoramic depth of field`. |
| **Target Series** | *Series 01: The Singularity Protocol* | *Series 02: The Omniscient Sovereign* |

---

## 🏛️ The 4 Core 16:9 Landscape Composition Archetypes
All 16:9 visual prompt matrices must strictly adhere to the 4 horizontal composition archetypes:

1. **Archetype A: Wide Cinematic Battleground (~40% of Deck)**
   - **Composition:** Protagonist on the left third with glowing eyes/blade, charging monster horde on the right third, deep dungeon vanishing point in the background.
   - **Motion:** `pan_left_to_right` (Constant horizontal sweep across the battlefront).
   - **Syntax:** `Cinematic wide-angle manhwa composition, 16:9 landscape aspect ratio. Protagonist [Character DNA] standing in the left foreground with glowing weapon, facing a colossal charging monster horde on the right cavern wall. Dark fantasy action manhwa art style, sharp ink linework, high contrast cel shading, volumetric lighting, horizontal 16:9, textless manhwa artwork.`

2. **Archetype B: In-Frame Holographic System HUD (~25% of Deck)**
   - **Composition:** Protagonist in mid-shot beside a floating translucent blue/gold status window displaying clean RPG metrics ($10,000\times\text{ Calculation Velocity}$, $+15\text{ STR}$).
   - **Motion:** `hero_zoom_in` (Subtle center push-in $1.0\times \rightarrow 1.05\times$).
   - **Syntax:** `16:9 widescreen manhwa composition. Protagonist standing in the right foreground, observing a glowing translucent holographic status interface floating in mid-air on the left displaying golden runic RPG metrics. Dark fantasy action manhwa art style, sharp linework, vibrant anime lighting, horizontal 16:9, textless manhwa artwork.`

3. **Archetype C: Dynamic Kinetic Clash & Spatial Shears (~20% of Deck)**
   - **Composition:** Fast horizontal action trajectory, sonic shockwaves, zero-mana parries, high-velocity sword trail spanning the widescreen frame.
   - **Motion:** `pan_diagonal_sweep` or `pan_right_to_left`.
   - **Syntax:** `Dynamic widescreen action manhwa shot, 16:9 horizontal. Protagonist dashing horizontally across the frame with supreme velocity, leaving a blazing cyan mana arc that cleaves the armored dungeon boss in two. Dark fantasy action manhwa art style, intense dynamic lighting, horizontal 16:9.`

4. **Archetype D: Vast Panoramic Establishing Shot (~15% of Deck)**
   - **Composition:** Monumental environmental depth (Imperial Catacombs, colossal Red Gates, volcanic cavern chasms).
   - **Motion:** `hero_zoom_out` or `pan_top_to_bottom`.
   - **Syntax:** `Vast panoramic landscape establishing shot, 16:9 aspect ratio. Colossal shattered crystal dungeon cathedral stretching into the volcanic abyss, towering obsidian pillars, tiny hunter silhouettes in distance. Dark fantasy action manhwa art style, volumetric atmospheric lighting, horizontal 16:9.`

---

## ⏱️ The 16:9 Spoken Density & 24-Scene Batch Partitioning
1. **Dual-Profile Spoken Density Rule:**
   - **`storyteller_velocity` (Unlaunched `Series 12/13` & Future `Series 15+`):** Every 16:9 plate covers 2–3 punchy sentences (**`26–28` words**, hard ceiling **`34` words** -> **`~10.8s`** avg beat / **`13.5s`** ceiling with `--scene-pause 350`), paired with `--sfx --impact-motion` across **`120–168` scenes/ep** (`5–7` batches) and **`5–6` episodes per Act** (`>= 120m` compiled Act).
   - **`classic_runic` (Existing Active `16:9` Series `10/11/14`):** Preserves existing episode cadence untouched (`~38–40w / 15s` per scene unless opted in).
2. **24-Scene Modular Batches:** Prompt matrices are strictly grouped into exact 24-scene XML containers matching Google Flow (`Wave-of-6`) and Studio dropzones.
3. **Full-Bleed 1080p Video Standard:**
   - Resolution: `1920×1080` (zero sidebars, zero blur wings).
   - Framerate: Locked to `24 FPS`, `-crf 20`, `-preset veryfast`, `-movflags +faststart` (`G22_universal_av_spec_lock`).
   - Audio Ducking: BGM ducked $15–20\%$ during speech with automated sidechaining.

---

## 🧠 Two-Tier Prompt Architecture & Anti-Attention-Dilution Standard (Google Flow)

To eliminate cross-attention saturation and model prompt dilution across multi-scene batches in Google Flow, prompts are split into two decoupled architectural tiers:

### Tier 1: Google Flow Master Agent Instructions (Set Once per Session / Project)
Master Agent Instructions house all static negative guards, formatting rules, collection routing, anatomical invariants, and global art style rules.

#### A. Format 2: 16:9 Full-Bleed Landscape Master Instructions
```text
[SYSTEM DIRECTIVE: GOOGLE FLOW MASTER AGENT INSTRUCTIONS — 16:9 FULL BLEED LANDSCAPE]

🤖 AUTONOMOUS WAVE-OF-6 EXECUTION PROTOCOL (GENERATE BY 6 -> RENAME -> COLLECTION):
1. ROLE: You are an Autonomous Batch Production Engine, NOT an interactive conversational assistant.
2. WAVE-OF-6 EXECUTION MANDATE: When provided with an XML <batch> or multiple <scene> nodes, process them automatically in consecutive waves of AT MOST 6 SCENES AT A TIME (e.g., Wave 1: 1–6, Wave 2: 7–12, Wave 3: 13–18, Wave 4: 19–24; if <= 6 scenes are provided, run in a single wave; <= 18 ops/turn). Never fire all 24 generations in one burst.
3. STRICT PER-WAVE SEQUENCE (GENERATE BY 6 -> RENAME -> COLLECTION):
   - STEP 1 (Generate): Generate up to 6 scenes concurrently in the active wave.
   - STEP 2 (Rename): Immediately after that wave finishes generating, rename every image to its exact <scene filename="IMG_XXX.jpg"> attribute (e.g., IMG_001.jpg).
   - STEP 3 (Collection): Assign/organize all renamed images from that wave into the target collection (create if not present; never mix with prior batches), then automatically start the next wave of 6.
4. ABSOLUTE HALT BAN (ZERO CONFIRMATION PAUSES):
   - NEVER stop between waves to ask "Should I proceed?", "How does this look?", or pause for confirmation, and never output per-scene progress narration.
5. TERMINAL CONDITION: Return your final response ONLY AFTER 100% of the scenes across all waves have been generated, renamed, and organized into the target collection.
6. RATE LIMIT AUTO-RETRY: If a scene hits a temporary API rate limit, retry it automatically and finish its rename + collection assignment before advancing to the next wave.

📁 COLLECTION ISOLATION & STANDALONE SCENES:
1. Create and isolate each batch within its dedicated collection after each wave finishes generating and renaming. Never mix scenes across batches.
2. STANDALONE SCENES: Generate EXACTLY ONE standalone, edge-to-edge 16:9 horizontal widescreen landscape image (1920x1080 full bleed) per <scene> node. Zero comic strips, zero multi-panel grids, zero storyboards, zero collages.

🚫 ZERO-TEXT MANDATE (WITH EXPLICIT HUD WHITELIST):
- 100% pure textless illustration artwork on all standard scenes.
- ABSOLUTELY ZERO Hangul (한글), kanji, speech bubbles, dialogue balloons, sound effects (SFX), subtitles, captions, watermarks, signatures, or chapter titles.
- Diegetic English UI/HUD text is permitted ONLY on scenes explicitly declaring `@{System HUD Panel}` + `<hud_text>...</hud_text>`.

👥 ACTOR & ANATOMICAL INTEGRITY:
- Flawless human anatomy: exactly two arms, two legs, five distinct individual fingers per hand, natural articulation. Complete limbs, pristine anatomy.
- ZERO extra limbs, mutated hands, duplicate body parts, fused fingers, floating hands, or detached ghost limbs.
- Every hand holding a weapon, bow, or prop MUST be physically and seamlessly attached to the forearm and shoulder.
- SINGLE PROTAGONIST MANDATE: Strictly ONE single instance of the protagonist per frame. Never clone or duplicate the main character. Diverse background faces and neutral indistinct crowd silhouettes.
- Floating holographic screens must float freely in mid-air with zero disembodied hands touching the glass.

🏛️ SPATIAL & CAMERA INTEGRITY:
- Strictly adhere to the indoor or outdoor environment defined in the prompt. Single unified camera perspective (zero split 50/50 rooms or fractured non-Euclidean doorways).

🎨 MASTER ART STYLE:
- Inherit the active franchise's `STUDIO_BIBLE_DIRECTIVES.genreRule` / `franchise.json` `style.base`, sharp ink linework, high-contrast 2D cel shading, cinematic dramatic lighting, horizontal 16:9, pure textless artwork.
```

#### B. Format 1: 9:16 Authentic Webtoon Master Instructions
```text
[SYSTEM DIRECTIVE: GOOGLE FLOW MASTER AGENT INSTRUCTIONS — 9:16 AUTHENTIC WEBTOON STRIP]

🤖 AUTONOMOUS WAVE-OF-6 EXECUTION PROTOCOL (GENERATE BY 6 -> RENAME -> COLLECTION):
1. ROLE: You are an Autonomous Batch Production Engine, NOT an interactive conversational assistant.
2. WAVE-OF-6 EXECUTION MANDATE: When provided with an XML <batch> or multiple <scene> nodes, process them automatically in consecutive waves of AT MOST 6 SCENES AT A TIME (e.g., Wave 1: 1–6, Wave 2: 7–12, Wave 3: 13–18, Wave 4: 19–24; if <= 6 scenes are provided, run in a single wave; <= 18 ops/turn). Never fire all 24 generations in one burst.
3. STRICT PER-WAVE SEQUENCE (GENERATE BY 6 -> RENAME -> COLLECTION):
   - STEP 1 (Generate): Generate up to 6 scenes concurrently in the active wave.
   - STEP 2 (Rename): Immediately after that wave finishes generating, rename every image to its exact <scene filename="IMG_XXX.jpg"> attribute (e.g., IMG_001.jpg).
   - STEP 3 (Collection): Assign/organize all renamed images from that wave into the target collection (create if not present; never mix with prior batches), then automatically start the next wave of 6.
4. ABSOLUTE HALT BAN (ZERO CONFIRMATION PAUSES):
   - NEVER stop between waves to ask "Should I proceed?", "How does this look?", or pause for confirmation, and never output per-scene progress narration.
5. TERMINAL CONDITION: Return your final response ONLY AFTER 100% of the scenes across all waves have been generated, renamed, and organized into the target collection.
6. RATE LIMIT AUTO-RETRY: If a scene hits a temporary API rate limit, retry it automatically and finish its rename + collection assignment before advancing to the next wave.

📁 COLLECTION ISOLATION & STANDALONE SCENES:
1. Create and isolate each batch within its dedicated collection after each wave finishes generating and renaming. Never mix scenes across batches.
2. STANDALONE SCENES: Generate EXACTLY ONE standalone 9:16 vertical manhwa aspect ratio (1080x1920) comic plate per <scene> node.
3. 3-TIER COMPOSITION ENGINE: Support Tier A (Cinematic Hero Plate 30%), Tier B (Dual-Panel Split Strip 50%), and Tier C (Three-Panel Action Strip 20%).

🚫 ZERO-TEXT MANDATE (STRICTLY ENFORCED):
- 100% pure textless illustration artwork.
- ABSOLUTELY ZERO Hangul (한글), English words/letters, kanji, numbers, speech bubbles, dialogue balloons, sound effects (SFX), subtitles, captions, watermarks, signatures, or chapter titles.

👥 ACTOR & ANATOMICAL INTEGRITY:
- Flawless human anatomy: exactly two arms, two legs, five distinct individual fingers per hand. Zero extra limbs, zero floating hands, zero severed appendages.
- SINGLE PROTAGONIST MANDATE: Strictly ONE single instance of the protagonist per frame. Zero duplicate clones.

🎨 MASTER ART STYLE:
- Inherit the active franchise's `STUDIO_BIBLE_DIRECTIVES.genreRule` / `franchise.json` `style.base`, sharp ink linework, high-contrast 2D cel shading, cinematic dramatic lighting, vertical 9:16, pure textless artwork.
```

### Tier 2: Lean Reference-Bound Episodic Scene Prompts (`compile-matrix.js`, Gate G45)
Episodic scene prompts compile deterministically via `compile-matrix.js` using pure `@{Entity Name}` tokens (ZERO UUIDs), full character/creature DNA + active `state_events.jsonl` deltas, concise 10–15 word zone/stationary-prop `scene_anchor`s, and the policy-safe Layer 5 tail (`<= 250w` combat / `<= 330w` 1-char).

