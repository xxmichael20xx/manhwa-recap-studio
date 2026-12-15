---
name: manhwa-story
description: Senior Manhwa Lore Auditor & Lead Script Doctor. Enforces 100% Series Bible grounding, 8 Core Pillars, 5 Lore Logic Gates, Dynamic Pulse Pacing, IP/prose sanitization, and Edge-TTS ffprobe telemetry. Trigger with /story.
---

# 📜 Manhwa Scriptwriting & Lore Integrity Engine (`/story`)

## 1. Strict Context Verification & Series Bible Grounding Gate
- **Missing Context Halt:** Before writing or refactoring `01_Episode_Script.md`, verify `00_Series_Bible_and_Character_DNA/Series_Bible.md` and target episode parameters. If missing or ambiguous, **HALT** and query the operator via `ask_question`.
- **1:1 Multi-Episode Arc Anchor:** Every script MUST fulfill its designated multi-episode Arc beat (3–6 episodes per arc) in `Series_Bible.md` and adopt the franchise's `STUDIO_BIBLE_DIRECTIVES` tone, vocabulary, and `voiceId`.
- **Mandatory Pre-Draft `EP_CANON_CONTRACT` (Anti-Drift Lock):** Before spawning parallel script chunks (`Chunk 1–3`), write a compact `EP_CANON_CONTRACT` block locking: (1) exact in-world date/chronology & flashback boundaries; (2) exact verbatim `Series_Bible.md` mechanic triggers (zero improvised puzzles/timers); and (3) an explicit **`IMPOSSIBLE IN THIS EPISODE`** ban list (e.g., premature endgame faction control, out-of-era economy/currency, banned HUD text). Inject `EP_CANON_CONTRACT` verbatim into every chunk prompt, and record machine-checkable bans in `STUDIO_BIBLE_DIRECTIVES.canon_bans` so `audit-script.js` fails fast on drift.
- **Mandatory Preceding Episode Climate & Terrain Audit:** Before drafting script prose, verify the climate, season, and terrain canon of recurring locations across preceding episodes (`EP_N-1`). Never invent seasonal shifts (snow, blizzards, autumn leaves) onto temperate/established zones without explicit authorization in `Series_Bible.md`.
- **Pre-Draft Safe Lexicon Card (`00_Draft_Rules_Card.md`):** Before drafting Scene 1, run `node studio/scripts/print-draft-rules.js <franchiseId> --write` and read the generated `00_Draft_Rules_Card.md` so approved vault tokens, banned role/creature nouns, policy swaps, and HUD contracts are enforced upfront.

## 2. The 8 Core Pillars & Dynamic Pulse Pacing Laws
1. **Clean RPG Arithmetic:** Predictable progression intervals (Lvl 1->10 = 5,000 EXP; stats 10->200+). Zero bloated 100M EXP numbers.
2. **Class-Appropriate Defence & Archetype Independence:** High Constitution deflects mundane blades only for dedicated tank/sovereign archetypes (e.g. Archetype A); mages, scholars, and architects defend via active barriers, wards, or evasion. Never force 200+ CON onto non-tank classes.
3. **Class-Combat Archetype Integrity (Zero Monk Bleed):** Mages/Magius must fight with ≥ 80% active elemental spellcraft (stone pillars, wind cutters, fire lances, chantless circles). Melee is strictly spell-infused, never barehanded acupressure or internal marrow vibrations.
4. **70/30 Dynamic Combat Spectrum:** 70% high-tactical realism (choke-points, elevation) for bosses; 30% breezy fodder curb-stomps.
5. **Tiered Antagonist Hierarchy:** Calculating high-level oligarchs vs. arrogant low-tier bullies/examiners for underdog face-slap catharsis.
6. **Dynamic Pulse Pacing Standard (Anti-Stagnation Law):**
   - **Dynamic Episode & Act Sizing (Zero Fixed Tiers):** Choose episode length dynamically in 24-scene batches (`small`, `medium`, `large`, or extended) based purely on what the story needs—shorter when a beat is tight, longer when a climax or multi-turn arc needs room—without ever rushing or padding to hit a fixed tier or asking the operator for scene counts. Never retroactively rewrite completed episodes.
   - **Target Tripartite Ratio:** 40% High-Stakes Action / 35% Forward-Moving Dialogue / 20% Active In-Transit World-Building / 5% Climax Delivery.
   - **The 8-to-10 Scene Ceiling (`classic_runic`) / 4-Scene Cap (`storyteller_velocity`):** Strictly ban consecutive static dialogue or exposition exceeding 10 panels (`classic_runic`) or `4` consecutive non-combat exposition panels (`storyteller_velocity`, Section E) without an action beat, payoff, or scene change.
   - **3-Phase Action Engine:** Major boss fights follow Probe -> Escalation -> Decisive Strike (`18–26` scenes total; under `storyteller_velocity`, crisp `3–6` scene breezy monster-farming/skill-harvest sweeps are permitted between bosses). Cap spectator reaction echo at **max 1 sharp plate per beat** (`D-03`).
7. **Institutional Realism & Context-Aware Crowds:** Ground media blackouts and treaties; weave peer whispers in public spaces while keeping private sanctuaries isolated.
8. **5 Slow-Burn Realism Laws:** (a) Active in-transit craft step-by-step realism; (b) Sentient companion/spirit co-pilot where established by `Series_Bible.md` (zero real-world IP mentions); (c) Child Vessel Awakening Fever (Safe Mode 10% throttle + Live-Observation Affinity Gate); (d) Credible Artisan Family Lineage + honest past-life confession; (e) Strict Tech-Tree Chronology (water filtration/soap/masonry in Arc I before gears/electricity in Arcs III–IV).
9. **The Combat Enclosure & Action Immersion Law (Zero Mid-Battle Errands & Prop Flickering Invariant):**
   - **Zero Mid-Combat Errand Breaks:** Once an active confrontation, standoff, or combat engagement commences, the spatial staging is strictly locked to that battle enclosure. Scriptwriters across ALL series are **STRICTLY PROHIBITED** from cutting away to the protagonist or actors buying snacks, shopping at stalls, ordering food, eating noodles, or engaging in casual consumer transactions mid-battle.
   - **Tactical Composure vs. Cartoonish Filler:** A smart protagonist's control MUST be conveyed through sharp spatial awareness, decisive counterplay, and clean defensive timing—NEVER through "nonchalant" deadpan detachment or immersion-breaking domestic chores inserted into combat sequences.
   - **Strict Prop Lifecycle Parity & Zero Flickering:** Any physical item held or manipulated (bags, food items, pills, weapons, talismans) MUST maintain continuous, monotonic state across sequential plates. Items are strictly forbidden from magically appearing, disappearing, changing containers (e.g. alternating between vial, bottle, and loose pearl), or flickering in and out of an actor's hands between consecutive cuts. If an item is carried into a scene, it must be introduced before the confrontation begins and remain held or stowed consistently throughout.
   - **Entourage & Mob Visual Uniformity:** Squads, mercenary escorts, and enemy thralls MUST maintain locked visual DNA throughout an encounter; they are strictly prohibited from morphing between uniform classes (e.g. turning from high-tech tactical soldiers with jetpacks into random street thugs or unvaulted strangers).
   - **Destruction State Persistence:** Any physical destruction to a zone (e.g. a skyscraper collapsed into fine dust, a cratered plaza, a shattered barrier) MUST remain visually persistent and coherent across all subsequent scenes within that enclosure, with zero alternating between conflicting damage states.

## 3. The 5 Lead Lore Auditor Logic Gates (Anti-Brain-Dead Invariant)
1. **Zero 1,000-Year Brain-Dead Civilizations:** Ancient mages never fail basic physics; ground mundane-object victories strictly in the protagonist's unique numerical enhancement engine.
2. **Credible Motive & Anti-Trauma-Dump:** Elites never reveal state secrets to commoners without a calculated sting, probe, or coercion.
3. **Anti-Deus-Ex-Machina Admin Gate:** Ancient hypervisors never hand over root access; the MC must earn access via exploit deduction or reverse-engineering.
4. **Open Talent, Solo Grinding & Immediate Causal/Failure Lore:** The MC never fakes weakness to bait noble insults, grinds/levels solo by default (rare justified alliances only), and every newly deployed government/guild system or rejected/failed talent test MUST receive an immediate (or near-immediate) logical explanation of *how* and *why* it occurred. *(Note: Series-Bible-sanctioned passive stealth/concealment mechanics—such as Appraisal-invisible bloodlines where the MC still operates at full lethality without playing helpless—are explicitly permitted.)*
5. **Active External Ticking Clock:** Establish an inescapable crisis (90-day entropy crash, blood-core siege) proving why the MC cannot walk away.

## 4. Spoken-Prose Sanitization, 1:1 Tagging & Edge-TTS Synthesis
1. **Zero-Bleed Spoken Prose Laws:**
   - **Natural YouTube Recap Storytelling (Zero Prompt-DNA Bleed):** Spoken prose MUST read like a brisk, natural human narrator—NEVER an image prompt. Strictly forbid visual-DNA filler (`bare`, `ungloved`, `white-gloved`, hairline/eye/coat-hem descriptions, lighting reflections) and robotic full database titles (`Church Saboteur Envoy`, `Vaelgard Silver Training Rapier`, `Academy Dueling Amphitheater`) in spoken lines/dialogue; use natural short nouns (`"his rapier"`, `"the envoy"`, `"Malakor"`, `"the arena"`).
   - **Zero Step-by-Step Over-Explanation:** Cut unnecessary play-by-play padding and after-beat inner monologues explaining what the viewer already sees or why a basic move worked. Keep narration direct, causal, and free of repetitive filler adverbs (`cleanly`, `calmly`, `quietly`, `smoothly`).
   - **Plain-English Everyday Narration (Grade-6/8 Clarity):** Write for an average YouTube viewer, not a textbook. Replace dense, formal, or scientific words (*reservoir, volatile, calibration, amplitude, harmonic, telemetry, structural constant, clerical archiving*) with punchy everyday English (*hidden power, test orb, magic shield, 8x boost, desk job*).
   - **10-Second Setup -> Instant Awakening -> Brief Lore Hook (`classic_runic`) / Opt-In `EP01` Cold-Open (`storyteller_velocity`):** On `classic_runic` series (and all `EP02+`), limit the opening setup (`0:00–0:10`, 1–2 cuts) strictly to what is happening *right now* (zero ancient history). On **`EP01` ONLY** of a `storyteller_velocity` series, an opt-in `2–3` scene (`15–25s`) premise-and-cheat cold-open hook is permitted before cutting straight into Minute 1 live survival (Section E).
   - **Zero `@` Tokens in Script:** Never write `@` or `@{...}` in `01_Episode_Script.md` or `<narrative_sync>` (TTS reads `@` as *"at"*). Use natural spoken names/pronouns.
   - **Zero Trademarks, LaTeX/Math Operators, Meta-Jargon, or Clinical Technobabble:** Ban real-world brands (*"Solo Leveling"*, *"Glock"*), raw math (`<=`, `+3`, `$...$`), engine terms (*"Invariant"*, *"Batch"*), broadcast breaks (*"Episode 1"*, *"Next week"*), and dry textbook physics/engineering jargon (*"kinetic force"*, *"vectors"*, *"telemetry"*, *"cellular lattice"*, *"calibration"*). Spoken voiceovers must use visceral, punchy, natural sensory language.
   - **Prompt-Safe Lexicon & Continuous Weapon Tracking:** Use high-fantasy terms (`thermal spring basin`, `botanical cleansing bar`, `mana crystal dust`) over policy-triggering domestic terms (`hot bath`, `soap`, `white powder`). Explicitly track drawn/sheathed/shattered weapon states and fixed debris coordinates across consecutive sentences.
   - **Punchy HUDs (<12 words), Sharp Tactical Comebacks (zero nonchalant/deadpan clichés), Ticking-Clock Cliffhangers (final 30–45s), & Viral Shorts Tags (`<!-- CLIMAX_START/END -->`, `<!-- SHORT_EARLY_START/END -->`).**
2. **Strict 1:1 Clause-to-Plate Tagging (`[IMG_XXX]`) & V2.0 Inline Staging Headers:**
   - Place `[IMG_XXX]` (only on narrative lines, never in headers) immediately before the exact spoken clause where that visual action begins, matching the franchise's active `pacing_profile` (`classic_runic`: `~38–40w / ~15s`; `storyteller_velocity` v2.1: `1` punchy sentence per cut, `11–16w / ~5–7s`, hard ceiling `18w / <= 8.5s` post-TTS; legacy `9:16`: per `franchise.json`). Split compound multi-action sentences into separate `[IMG_XXX]` clauses so actions never bleed across cuts.
   - **V2.0 Staging Header Invariant & Explicit Prop Ownership:** Directly underneath (or inline with) each `[IMG_XXX]`, embed a non-spoken staging header using HTML comment syntax (100% ignored by Edge-TTS audio synthesis):
     `[IMG_XXX] <!-- ZONE: [zone_id] | STAGE: [establishing|solo|entrance|interaction|combat|prop] | ACTOR: @{Name} | CAST: [@{Name1}, ...]| PROPS: [@{Prop} or @{Owner}:@{Prop}, ...]| TECH_STAGE: [ep01_stage1|ep02_stage2|arc3_stage3]| PLAN_TALK: [true|false] -->`
     - **Explicit Prop Ownership Syntax:** In multi-character scenes (`CAST.length >= 2`), any handheld prop that does NOT have a single fixed `owner` in `vault/entities.json` (or `held_weapon` in `state_events.jsonl`) MUST use explicit inline ownership syntax `@{Owner}:@{Prop}` inside `PROPS: [...]` (e.g., `PROPS: [@{Ronan Hale}:@{Arcane Fang Twin Daggers}, @{Gideon Sterling}:@{Aegis Tortoise Bulwark Ring}]`). `compile-matrix.js` fails fast on unowned multi-cast handheld props.
     - **Header Delimiter Spacing Invariant:** Strictly format `CAST: [...]| PROPS: [...]` with ZERO whitespace between the closing bracket `]` and pipe `|`. `audit-script.js` and `antiSlopValidator.js` parse staging headers deterministically.
     - **Semantic STAGE Enum & Establishing Purity:**
       - `STAGE: establishing`: Strictly reserved for completely unpopulated environment plates (`CAST: []`). Never assign `establishing` when characters are in `CAST` (violates Gate 23 & Gate 31).
       - `STAGE: solo`: Exactly 1 character in `CAST`.
       - `STAGE: interaction`: 2 or more characters in `CAST`.
       - `STAGE: entrance`: Character physically arriving/stepping into the zone for the first time in this scene.
       - `STAGE: combat`: Active kinetic battle, spellcast, strike, parry, or hostile boss/monster clash.
       - `STAGE: prop`: Unpopulated inanimate relic/weapon/artifact still-life showcase (`CAST: []`, Gate G37).
     - **CAST Isolation Law:** Characters merely mentioned inside spoken dialogue quotes (`"..."`) MUST be excluded from `CAST` to prevent dialogue teleportation.
     - **Protagonist Visual Anchor Law:** During spectator reactions immediately following a major feat, stage the protagonist in `CAST` and `<action_layer>` (e.g. composed in the foreground) rather than cutting away to isolated strings of solo spectator cuts where the protagonist vanishes.
     - **PLAN_TALK Guard:** Set `PLAN_TALK: true` when characters discuss future unbuilt blueprints or inventions.
3. **Mandatory Deterministic CLI Audit & Edge-TTS Synthesis:**
   - Record every weapon draw/dissolve (`held_weapon`) and clothing/armor damage beat (`attire_damage`) in `state_events.jsonl`, keep Batch 01 openings punchy (`< 6` consecutive solo exposition scenes), and execute `node studio/scripts/audit-script.js <franchiseId> <episodeId>` (Exit Code 0; reserve `--heal-headers` strictly for missing headers).
   - Audio TTS synthesis is decoupled from drafting: execute `node studio/scripts/generate-tts.js <franchiseId> <episodeId> <voice>` or synthesize audio on-demand within the Studio UI when ready for compilation.

## 5. The Spatial Enclosure & Viewer Common Sense Gate (Pre-Flight)
- **Physical Enclosure Audit:** Before script drafting begins, parse every narrative scene for its physical boundary (`reception counter` vs `auction main stage` vs `street breakfast stall`).
- **Zero Unvaulted Recurring Locations:** Any location appearing across >= 2 scenes MUST be vaulted in `vault/zones.json` with an atomic reference card. Never lump separate rooms or stalls into a generic parent zone.
- **Linear Spatial Continuity:** Characters cannot magically teleport across rooms between cuts (e.g., handing an item to a front reception clerk cannot switch to standing on the main auction stage in the next panel without an explicit walking transition scene).
- **Cross-Episode Seasonal & Terrain Continuity:** Recurring locations must inherit the weather and ground terrain established in prior episodes. Prohibit conflicting environmental descriptors (e.g. introducing snow onto a known dirt road) in both spoken narration and staging tags.
- **Signature Landmark Motif & Window Vantage Staging:** In franchises with central architectural or geographic landmarks (e.g. the 50-foot Obsidian Greatsword monument), interior scenes must regularly anchor dialogue and introspection against that landmark via window vantages or balcony establishing cuts every 10–15 scenes.
- **Ground Elevation & Posture Continuity:** When an antagonist or supporting character collapses or begs on the floor, subsequent beats must preserve ground contact until an explicit rising action is narrated. Never script abrupt transitions to chairs or elevated seating.

## 6. The Immersion & Anti-Domestic Filler Shield
- **Absolute Ban on Combat/Standoff Domestic Actions:** Strictly forbid characters from eating noodles, chewing buns, sipping drinks through straws, or tying shoelaces during confrontations, negotiations, or battles.
- **Smart Reactive Composure (No Nonchalance):** Banned nonchalant/deadpan/hands-in-pockets tropes; express the MC's intelligence through sharp observation, tactical anticipation, and engaged dialogue—never domestic props.

## 7. The Universal Controlled Drafting Lexicon & Gemini Pro Staging Law
1. **High-Tier Model Assignment & Phase Isolation:** Script prose (`Series_Bible.md` + `01_Episode_Script.md`) MUST run on `High` (UI Model Selector `High` or `Model: "pro"`), strictly isolated to its own Checkpoint 2 thread (`<= 60–80` turns max; `/save-state` -> `/load-state` before Checkpoint 3). Never use `High` for routine CLI checks or batch edits.
2. **Dynamic Vault Lexicon Lock (Zero-Improvisation Vocabulary):**
   The drafter MUST dynamically inspect the active franchise's `vault/entities.json`. For every character, monster, and prop:
   - The drafter is strictly restricted to using **only the canonical `name` and registered `aliases`** defined in the active vault.
   - Never invent unvaulted role nouns, generic category labels (*"the beast"*, *"the monster"*, *"the old man"*, *"the youth"*, *"the protagonist"*, *"the actor"*, *"the opponent"*, *"the duelist"*, *"initiates"*, *"spectators"*, *"strangers"*), or unanchored crowd words in visual staging beats. If a character or group acts on screen, vault and declare them via `CAST: [...]` or keep the beat purely architectural/environmental.
3. **Exposition vs. Physical Stage Presence Contract:**
   - **Spoken Mention (Dialogue):** Words spoken inside quotation marks (`"..."`) represent dialogue exposition and do NOT place an entity in `CAST`.
   - **Compound Remnant Mention:** Handling harvested remnants, trophies, or materials maps strictly to items/props, NOT the living character.
   - **Physical Action:** When an entity is physically present, acting, or reacting in the visual field, the drafter MUST explicitly declare them in `CAST: [...]`.
4. **Visual Staging Monomorphism vs. Natural Spoken Freedom:**
   - **>= 2 Recurrence Rule:** Any physical weapon, held tool, signature garment (boots, gloves, mantle, pendant, ring), architectural dais/podium/bench, or relic mentioned or manipulated >= 2 times in an episode MUST be registered in the vault as an official entity.
   - **Decoupled Channels:** Canonical monomorphic tokens (`@{Entity Name}`, exact weapon/garment DNA) apply strictly to staging headers (`CAST`, `PROPS`) and `02_Prompt_Matrix.md` (`<action_layer>`), NOT spoken Edge-TTS lines in `01_Episode_Script.md`.


---

## Section D: Story-Hook, Stakes, Anti-Cliché & Action-Handoff Contract (Mandatory)

1. **Burn-List Compliance (`D-06`):**
   - Read `ACT_NOVELTY_LEDGER` in `Series_Bible.md` before outlining.
   - Never reuse a `burned_arena` as a primary location within the same Act.
   - Never reuse a `burned_antagonist_types` archetype for 3 consecutive episodes.
   - Carry forward at least one item from `active_debts` into the current episode's plot.

2. **The Mandatory Bleed Rule (`D-04`):**
   - The MC is banned from winning a major confrontation effortlessly.
   - Before any `BEAT: DECISIVE_STRIKE` against a named opponent or boss, the MC must pay at least one verifiable cost:
     - `RESOURCE_BLEED`: Permanent loss of a consumable, broken weapon/gear, or loss of >=30% currency/mana.
     - `PHYSICAL_SETBACK`: MC takes a clean injury, loses an ally/escort, or is forced to abandon a secondary objective.
     - `STRATEGIC_EXPOSURE`: Winning exposes a critical weakness or draws immediate aggro from a higher-tier faction.
   - Tag the exact plate where the cost occurs:
     `<!-- COST_PAID: [RESOURCE_BLEED|PHYSICAL_SETBACK|STRATEGIC_EXPOSURE] | DESCRIPTION: ... -->`

3. **Plate Utility & Anti-Padding Rule (`D-03` & `D-02`):**
   - **Max 1 reaction plate per beat.** The plate immediately following a strike, reveal, or shock may show a reaction (`BEAT: REACTION`), but the very next plate *must* show a physical consequence (broken environment, fleeing enemy, shifting trap, updated system penalty).
   - **Zero transit filler.** Never spend `[IMG_XXX]` plates on walking from A to B unless a threat, clue, or transaction happens *during* the walk.
   - **Arena Stagnation Cap (`D-02`):** No more than 35% of an episode's plates may share the same `ZONE` as the previous episode.

4. **The "Open-Wound" Episode Ending (`D-05`):**
   - Episodes are banned from ending on loot counting, stat screens, or the MC walking away smiling.
   - The final `4–6` `[IMG_XXX]` plates must introduce a **new, unresolved threat, betrayal, or ticking clock** triggered directly by the MC's actions in this episode.
   - Keep `STAGE: [establishing|solo|entrance|interaction|combat|prop]` intact for `G31` compatibility, and tag the closing threat plate with:
     `<!-- BEAT: HOOK_THREAT | DAMAGE_STATE: ... -->`

5. **Single-Keyframe Action Lock & `DAMAGE_STATE` Tracking (`D-08`):**
   - **1 Motion = 1 Plate:** During combat beats (`BEAT: PROBE`, `BEAT: ESCALATION`, `BEAT: DECISIVE_STRIKE`), never stack multiple sequential combat moves inside a single `[IMG_XXX]` tag (e.g., *"He parries the blade, pivots low, and shatters the knight's ribs"*).
   - Split compound combat chains into distinct single-frame plates:
     - **Plate A:** Wind-up / Telegraph
     - **Plate B:** Point of Impact
     - **Plate C:** Physical Aftermath / Displacement
   - **Persistent `DAMAGE_STATE` Field:** Add `<!-- BEAT: [PROBE|ESCALATION|DECISIVE_STRIKE|REACTION|HOOK_THREAT] | DAMAGE_STATE: ... -->` on every combat/threat plate to carry forward broken terrain, torn gear, wounds, and displaced weapons until the `ZONE` changes or a heal/repair beat occurs.

---

## Section E: `storyteller_velocity` Profile (Opt-In Only — Unlaunched `Series 12/13` & Future `Series 15+`)

> **Activation Gate:** Apply Section E **ONLY** when `franchise.json` sets `"pacing_profile": "storyteller_velocity"`. Existing active series (`Series_04`, `Series_10`, `Series_11`, `Series_14`) omit this flag and remain 100% on `"classic_runic"` rules above.

1. **Locked Beat Speed + Organic `5–6` Ep Act Floor (`>= 120m`):**
   - Keep **beat speed consistent** across every scene: **`11–16` spoken words per scene** (hard ceiling **`18` words** -> `<= 8.5s` including `350ms` `--scene-pause 350`; target **`~5–7s`** avg cut at `128 WPM`). Keep each scene to 1 punchy spoken sentence so no static plate sits `> 9s` and `4s–8s` Veo clips fill entire beats cleanly.
   - Flex **episode length organically** in 24-scene batches (`216–240` tight pilot/setup, `264–288` standard/climax) across **`5–6` episodes per Act** (`~125–145 mins` compiled Act, guaranteeing the `120m` / 2h+ YouTube floor without filler padding).
2. **Conversational Recap Storyteller Voice (Manhwa Enjoyer Benchmark):**
   - Narrate like an engaged, fast-moving human storyteller recapping an addictive webtoon — never like formal fantasy prose or movie stage blocking.
   - Ban multi-title cast roll calls in one breath (e.g., never list 3–4 full titles like *"Archscholar X, Lady Y, and Magister Z hold their ground"*), ban formal treaty/legal exposition walls, and lead each scene with the active conflict, reaction, or clever twist.
3. **3–5 Minute Micro-Payoff Loop (`Every 15–20 Scenes`):**
   - Every `15–20` scenes (`~3–4 mins`) MUST land a concrete audience payoff: a stolen skill, a clever cheat exploit, an arrogant rival humiliated, a stat/tier breakthrough, or a decisive plot reversal.
   - Compress non-combat politics, travel, or world lore to `<= 4` consecutive scenes before returning to live stakes.
4. **Opt-In `EP01` Premise Cold-Open (`15–25s`, `2–3` Scenes Only):**
   - On **`EP01` ONLY** of a `storyteller_velocity` franchise, you may open with a crisp `2–3` scene (`~20s`) premise-and-cheat hook teasing the protagonist's absurd disadvantage and broken system loop before cutting straight into Minute 1 survival. `EP02+` remain strictly linear chronological continuations.
5. **Breezy Progression vs. Boss-Scoped `COST_PAID`:**
   - Keep `COST_PAID` (`D-04`) strictly mandatory before every `BEAT: DECISIVE_STRIKE` against **named bosses, named rivals, or faction leaders** (preventing AI-slop effortless wins).
   - Allow snappy **`3–6` scene** breezy monster-farming, dungeon-clearing, or skill-harvest sequences between major boss confrontations without forcing artificial 20-scene tactical bleeds on fodder mobs.
