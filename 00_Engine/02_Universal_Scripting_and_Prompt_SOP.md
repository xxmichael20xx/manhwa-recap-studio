# 📝 Universal Scripting & Prompt Matrix SOP
## Standard Operating Procedure for Multi-Format Scripting & Prompt Generation

> **Module:** Engine Core (`00_Engine/02_Universal_Scripting_and_Prompt_SOP.md`)  
> **Target Audience:** Scriptwriters, Audio Engineers, and AI Agents

---

## 1. Standardised Per-Episode File Kit

Whenever launching or drafting a new episode (`EP01`, `EP02`, `EP03`, etc.) under any franchise, create a dedicated folder with these three core files:

```text
EP[XX]_[Episode_Slug]/
├── 01_Episode_Script.md         <- Spoken narrative prose + timestamped retention markers
├── 02_Prompt_Matrix.md          <- Sequenced table of visual prompt tags [IMG_001] to [IMG_025]
└── 03_CapCut_Production_Notes.md <- Specific SFX triggers, dynamic shake moments, thumbnail text
```

---

## 2. Multi-Episode Arc Architecture Law & Dynamic Organic Batch Scaling

1. **The Multi-Episode Arc Architecture Law (Zero 1-Arc = 1-Episode Confabulation):**
   - An Arc is NEVER equal to a single episode. Every franchise Series Bible (`Series_Bible.md`) organizes seasons into multi-episode arcs (typically 3–6 episodes per arc; e.g. Season 1 = 18 episodes across 4 Arcs: Arc I: Inciting Incident & Underdog Awakening, Arc II: Institutional Infiltration & The Great Trial, Arc III: Dimensional Rupture & Syndicate War, Arc IV: Global Awakening & Sovereign Ascension).
   - Rushing or compressing an entire Arc into 1–2 episodes is strictly prohibited. Every episodic script must declare its parent Arc and Episode sequence.

2. **Organic Narrative Pacing & Dynamic Scaling ($\lceil N_{\text{scenes}} / 24 \rceil$):**
   - Episodes across all franchises have **NO rigid batch quotas**. Strictly forbidden from forcing an episode to be arbitrarily 3 batches, 9 batches, or 13 batches.
   - An episode's runtime and scene count are governed strictly by the organic progression of its story arc, natural micro-payoffs, and climactic cliffhangers.
   - Whatever total scene count $N_{\text{scenes}}$ the organic story requires is partitioned into sequential 24-scene Google Flow batches (`Batch 01`, `Batch 02`, ..., `Batch K`), where the terminal batch may contain $\le 24$ scenes.
   - **The Dynamic Pulse Pacing Standard (Anti-Stagnation Law):**
     * **Golden Ratio Target:** 40% High-Stakes Action & Physical Stakes / 35% Purposeful Forward Dialogue / 20% Active In-Transit Worldbuilding / 5% Cliffhanger Climax.
     * **The 8-to-10 Scene Ceiling:** Strictly forbidden from allowing consecutive dialogue or static exposition to exceed 8–10 consecutive scenes without a physical action, scene transition, or fresh environmental conflict.
     * **Multi-Stage Detailed Action (18–26 scenes per major fight):** Action sequences must follow a 3-Phase progression (Phase 1: Tactical Probe & Hazard Identification -> Phase 2: Counter & Escalation -> Phase 3: Decisive Lethal Strike) to ensure fights are deep, tactical, and visually stunning without bloating the overarching story.
     * **Reaction Echo Cap:** Spectator and bystander shock is strictly capped at **max 1 sharp plate per beat** (`D-03`) before moving immediately to consequences and next objectives.

---

## 3. The Universal Prompt Matrix Formula (Dual-Format Architecture: 9:16 Vertical vs 16:9 Landscape)

Every visual prompt generated must strictly follow the franchise's locked aspect ratio—**9:16 Vertical Webtoon** (`1080x1920`) or **16:9 Full-Bleed Landscape** (`1920x1080`)—and this 6-part construction formula to guarantee visual consistency and peak retention:

$$\text{Prompt} = \text{[Style Anchor]} + \text{[Character Reference Seed]} + \text{[Spatial Environment]} + \text{[Action / Kinetic Pose]} + \text{[Camera Angle \& Lighting]} + \text{[Anatomical Quality Directives]}$$

### Universal Rules for Prompt Matrices:
1. **Dynamic Format Fidelity (9:16 Vertical vs 16:9 Landscape):** All prompts must specify the exact franchise format (`9:16 vertical format` or `horizontal 16:9 widescreen full-bleed landscape`). Never mix conflicting aspect ratio tokens.
2. **Dual-Profile Pacing Law (`classic_runic` vs. `storyteller_velocity`):**
   - **`classic_runic` (Default for Existing Active Series `04/10/11/14`):** Preserves each franchise's established `franchise.json` cadence (`~15s` / `38–40w` on existing `16:9` acts; `168`-plate `~10.7s` Tier A/B/C spec on `Series_04`).
   - **`storyteller_velocity` (Opt-In for Unlaunched `Series 12/13` & Future `Series 15+`):** Consistent **`26–28w/scene`** (max `34w`, **`~10.8s`** avg beat / **`13.5s`** ceiling with `--scene-pause 350`), organic **`120–168` scenes/ep** across **`5–6` episodes per Act** (`>= 120m` / `2h+` compiled Act floor), conversational storyteller voice, and `15–20` scene micro-payoff cadence.
3. **Mandatory Anatomical Negative Directives:** Every prompt MUST include:
   ```text
   cleanly rendered hand linework, distinct individual fingers, detailed knuckles, perfectly drawn footwear, crisp pupil reflections, no character cloning, no duplicate protagonist, no foreground strangers stealing focus, natural blurred background crowd in public spaces, strictly private interior room with zero extra characters, no floating hands, no detached hands, no disembodied hands touching screens, no morphing artifacts, no missing fingers, no extra limbs, complete limbs, no split-room perspectives, pure 100% textless artwork, no speech bubbles, no comic SFX, no photorealistic 3D CGI
   ```

### Example Standardised Prompt Entry (XML Batch Schema):
```xml
<scene id="IMG_001" filename="IMG_001.jpg">
IMG001, @{Ethan Drake - Outcast}, 9:16 vertical format, wide subterranean dungeon exit establishing shot, [Foreground]: @{Ethan Drake - Outcast} walking with hunched posture, carrying a heavy rusted iron rig with dual bronze mana canisters strapped across shoulders, [Background]: elite hunters in glowing cyan power armour, dark stone tunnel, misty floor, cleanly rendered hand linework, distinct individual fingers, detailed knuckles, perfectly drawn footwear, crisp pupil reflections, no character cloning, no duplicate protagonist, no foreground strangers stealing focus, natural blurred background crowd in public spaces, strictly private interior room with zero extra characters, no floating hands, no detached hands, no disembodied hands touching screens, no morphing artifacts, no missing fingers, no extra limbs, complete limbs, no split-room perspectives, pure 100% textless artwork, no speech bubbles, no comic SFX, no photorealistic 3D CGI
</scene>
```

---

## 4. Audio Pacing & Phonetic Notation Rules

1. **Dramatic Breathing & Suspense:**
   * Insert em-dashes (`—`) for 0.5-second dramatic pauses before shocking revelations.
   * Insert ellipses (`...`) for fading ambience and atmospheric silence.
2. **Combat Cadence:**
   * Use staccato, punchy sentences during high-action combat (e.g. *"Step. Pivot. Strike."*).
4. **The 4 High-Retention Storytelling Directives:**
   * **Linear Chronological Continuity (with Opt-In `EP01` Premise Hook for `storyteller_velocity`):** All `classic_runic` episodes and all `EP02+` scripts maintain strict 1:1 linear chronology (zero *"X Days Earlier..."* loops). On `EP01` ONLY of a `"storyteller_velocity"` franchise, a `2–3` scene (`15–25s`) premise-and-cheat cold-open hook is permitted before cutting directly into Minute 1 survival.
   * **Punchy System HUD Voiceovers:** Keep spoken holographic system notices under 12 words with crisp impact and zero academic jargon (e.g. `[SYSTEM: CALCULATION RATE 10,000x. ENEMY TRAJECTORY PREDICTED.]`).
   * **Smart, Reactive Protagonist (Zero Deadpan Slop):** Replace unbothered/deadpan tropes with sharp, calculating, visibly engaged protagonist reactions and decisive tactical counterplay.
   * **Ticking Clock & Looming Threat Outro Hook:** End the episode with an unresolved external crisis in the final 30–45s to maximize binge-watching.

---

## 5. Franchise Character Vault & Reference Sheet Standard

Prior to drafting any episodic prompt matrix, every franchise must initialize its **Character Vault** in `/01_Franchises/Series_XX/character_vault/` containing:

1. **Character DNA Sheets (`characters.json`):**
   - **Protagonist (Tier 1):** Master prompt anchor, facial features, hair undertones, signature attire, and weapon loadout using pure `@{Entity Name}` tokens (e.g. `@{Kaelen Thorne}`).
   - **Primary Antagonist (Tier 2):** Arrogant noble scions, corrupt guild captains, and syndicate executives.
   - **Supporting Evaluators (Tier 3):** Senior academy examiners, forensic proctors, and alchemist scholars.
2. **Master Character Reference Plates (16:9 / 9:16):**
   - High-fidelity textless character concept art saved as `character_vault/01_Protagonist_Master_Plate.jpg` matching Midjourney `--cref [URL] --cw 80` standards.
3. **Mandatory Token Injection:**
   - 100% of visual prompt entries `[IMG_001]` to `[IMG_XXX]` must anchor to their corresponding Character DNA tokens (`@{Character}`) to eliminate diffusion attention splitting or visual drift.

---

## 6. The 100% Spatial Environment Enclosure & Bit-for-Bit Script Alignment Invariant

To guarantee complete visual cohesion across all generated storyboard plates and eliminate AI drift:

1. **Locked Spatial Enclosure Strings:** Define a master 25-word environment string per story location and copy it verbatim into every prompt of that cluster without altering a single word.
2. **Exact Entity Alignment:** Every named monster, prop, and combat maneuver in the voiceover audio must match the visual prompt description 1:1.
3. **No Shortened Prompts:** All XML scene nodes must be 100% complete and unabridged to prevent diffusion hallucination.

---

## 7. The 13 Zero-Speculation Prompt Construction Standard

Every single prompt entry generated across all franchises must adhere unconditionally to the 13 Zero-Speculation Invariants:
1. **Compositional Screen Pinning:** Pin subject coordinates to screen thirds (`left third`, `center-stage`, `right third`).
2. **Chronological Wardrobe Locking:** Explicitly describe current narrative attire per cut to prevent costume hallucination.
3. **Multi-Actor Identity Binding:** Every multi-person scene MUST identify all actors with distinct demographic tokens (age, outfit, hair, role) and mandate `strictly distinct individuals, zero duplicate protagonist`.
4. **Background Crowd De-Identification:** Audiences/classrooms must use `diverse, softly blurred, indistinct silhouettes with varied hairstyles and ZERO duplicate faces matching the protagonist`.
5. **Exact Skeletal Contact Geometry:** Describe physical grip mechanics on all weapons, papers, and artifacts (`left hand firmly clasped around the wrapped wooden riser of the recurve bow, right fingers hooked on the bowstring`).
6. **Orthogonal Action Perspective:** Enforce natural anatomical angles (`three-quarter front view`, `eye-level framing`) to prevent spinal twist artifacts.
7. **HUD Quadrant Space Pinning:** System interfaces MUST float in open background quadrants (`upper-right quadrant of empty air`) with clear facial clearance.
8. **Dominant Illumination Locking:** Specify the single primary light source per room (`overhead brass chandeliers`, `bioluminescent teal moss`, `sunset amber rays`).
9. **Context-Scoped Environmental Enclosures:** Strictly partition spatial strings per room, eliminating cross-room prop teleportation.
10. **Decoupled Floating HUDs & Exact `<hud_text>` Contract (Zero-Disembodied-Hand Invariant):** Floating holographic system screens, diagnostic menus, and stat windows MUST declare `<hud_text>...</hud_text>` (or remain 100% textless when no HUD prop is declared) matching `state_events.jsonl` and `rpg_state_ledger.json` (`hud_render_template` per HUD entity). Characters viewing the screen must have both arms physically anchored to their body with EXACTLY two arms—ZERO third hands, ZERO disembodied hands touching holographic screens.
11. **Single-Perspective Threshold Geometry (Zero Split-Room Distortion):** Doorways, airlocks, and entrance/exit transitions must be composed from ONE unified camera perspective inside a single space. NEVER render split 50/50 dual-room compositions. ZERO non-Euclidean door jambs, ZERO floating disconnected door panels, and ZERO split-dimensional geometry.
12. **Unabridged Universal Negative Anti-Slop Quality Clause:** Include the complete, entity-neutral negative guard on every scene node (`compile-matrix.js` Layer 5):
    `cleanly rendered hand linework, distinct individual fingers, crisp pupil reflections, zero character cloning, zero duplicate protagonist, zero floating hands, zero disembodied hands touching screens, zero ghost limbs, zero extra limbs, complete limbs, zero split-room perspectives, zero photorealistic 3D CGI` (plus `pure 100% textless artwork` on non-HUD scenes and per-entity `negative_guard` tokens from `vault/entities.json`).
13. **Mandatory Character Identity Anchoring & Zero-Anonymous-Actor Invariant:**
    - Every scene depicting combat action, physical impacts, punches, arrow releases, spellcasting, stat harvesting, emotional reactions, or scene presence MUST explicitly identify the acting character using their locked Character DNA token (`@{Character Name - Archetype}`) directly within the prompt body before the spatial enclosure.
    - **Zero Anonymous Actors:** The studio prompt engine and authoring agents are strictly forbidden from writing abstract action descriptions (e.g. "a fist punching a monster", "arrows striking targets", "swords clashing") without explicitly specifying the named actor delivering or receiving the action.
    - **1:1 Attribute-Token Synchronization:** Every `<scene>` XML node must include `<character_refs>@{Entity Name}</character_refs>` (or `<character_refs>@{Entity 1}, @{Entity 2}</character_refs>`) matching 100% bit-for-bit with the canonical name tokens defined in `characters.json` and `vault/entities.json`.

---


14. **The Lean Reference-Bound Prompt Standard (`Gate G45` <= 330w 1-Char, `+75w` Per Extra Cast):**
    - **Full Character DNA + Zone/Prop `scene_anchor`:** Characters and creatures emit full `dna` + `outfits` + active `state_events.jsonl` deltas, while `vault/zones.json` and stationary props use concise 10–15 word `scene_anchor`s so prompts stay sharp and free of diffusion attention dilution.
    - **Deterministic Compilation Parity:** `compile-matrix.js` enforces lean zone/stationary anchors while keeping full Layer 5 anti-slop tails and per-entity `negative_guard`s intact.
    - **Mandatory Weapon & Prop Entity Extraction:** Weapons and key props MUST be registered in `vault/entities.json` / `character_vault/items.json` (`placement`: `"handheld"` | `"stationary"`, explicit `"owner"` on handheld weapons) with standalone reference plates matching `franchise.format` (`16:9` for Series 07+, `9:16` for legacy) and passed under `item_refs`.
    - **Zero Legacy Override:** Lean Mode stays aligned with `compile-matrix.js` (`G45` ceiling) so full character DNA and Layer 5 safety clauses compile without bloat.

---

## 8. The Proactive Prompt Learning & Auto-Codification Protocol

Whenever any prompt correction, visual slop defect, diffusion anomaly, or new generation constraint is identified, calibrated, or resolved during production turns:
1. **Mandatory Dual-Action Requirement:** The agent is strictly forbidden from only silently patching the local prompt file for that single episode.
2. **Autonomous Proactive Codification Gate:** The agent MUST proactively initiate a codification step at turn end (via `/learn` proposal or interactive prompt modal) to persist the newly discovered invariant directly into `AGENTS.md` and the master `00_Engine/` codices.
3. **Zero-Reminder Standard:** The operator should never have to manually remind the agent to update master codices. Codification is an automated studio invariant.



---

## 9. V2.0 Inline Staging Headers & Deterministic Matrix Compilation

### 1. Mandatory Script Staging Headers (Phase 2 Invariant):
Every `[IMG_XXX]` tag in `01_Episode_Script.md` must include an inline HTML comment staging header (100% ignored by Edge-TTS audio synthesis):
```markdown
[IMG_001] <!-- ZONE: zone_id | STAGE: [establishing|solo|entrance|interaction|combat|prop] | ACTOR: @{Name} | CAST: [@{Name1}, ...]| PROPS: [...]| TECH_STAGE: [ep01_stage1|ep02_stage2|arc3_stage3]| PLAN_TALK: [true|false] -->
```
- **CAST Isolation:** Characters merely mentioned inside spoken dialogue quotes (`"..."`) MUST be excluded from `CAST` to prevent dialogue teleportation.
- **PLAN_TALK Guard:** When characters discuss future plans or unbuilt structures (glass kilns, water-wheels), set `PLAN_TALK: true` to prevent rendering unbuilt structures.

### 2. Deterministic 5-Layer Prompt Compiler (`compile-matrix.js`):
Storyboarding agents author only Layer 4 directing beats (`<action_layer>`, `<lens>`, `<layout>`). Running `node studio/scripts/compile-matrix.js <franchiseId> <episodeId>` deterministically binds Layers 1, 2, 3, and 5 from `Series_Bible.md`, `characters.json`, `items.json`, and `zones.json`, locking Gate G28 (Vantage & Elevation) and Gate G29 (Future-Plan Blocker).
