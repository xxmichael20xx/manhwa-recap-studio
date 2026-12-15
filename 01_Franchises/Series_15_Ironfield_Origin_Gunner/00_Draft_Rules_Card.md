# Safe Drafting & Visual Grammar Card — I Regressed 3 Years Before The VR Game Launched To Claim The Only Awakening Stone

> **Format:** `16:9` single-panel full-bleed | **Voice:** `en-US-AndrewNeural` (128 wpm) | **TTS Pause:** `--scene-pause 350` (350ms auto breath pause)
> **Pacing Profile (`storyteller_velocity`):** **6s avg/scene (11–16w, max 18w / <= 8.5s)** -> organic **240 / 264 / 288 scenes/ep** (`11` x 24-scene batches) across **5–6 eps/Act** (**>= 120m** compiled Act floor; `~21–30m/ep`).
> **Diagnostic Gate:** `30` plates (`3` scenes per 24-scene batch, Wave-of-6 multiple).
> **I2V Animated Clip Cap:** `<= 6` `PRIORITY_VIDEO` clips/ep (`1` Wave(s) of 6, `72` Flow credits; configurable via `franchise.json max_i2v_per_episode`).
> **RPG Contract:** `rpg_mechanics: true` -> HUD scenes MUST include `<hud_text>` matching `state_events.jsonl` (`LV`/`HP`/`MP`).

## 1. Approved Vault Tokens (Use ONLY These in CAST / PROPS / action_layer)
- **Characters (8):** @{Grant Hollis (IRL)}, @{Grant Hollis (VR)}, @{Ruth Hollis (IRL)}, @{Hannah Hollis (IRL)}, @{Frank Hollis (IRL)}, @{Mikaela Reyes (IRL)}, @{System Fairy Pip}, @{Bramwell Cole}
- **Creatures (6):** @{Dew Slime}, @{Cap Mushroom}, @{Pebble Turtle}, @{Amber Golem}, @{Crowned Dew King}, @{Sunforge Colossus}
- **Handheld Items (5):** @{Break-Action Mana Scattergun} (owner: grant_hollis_vr), @{Region Teleport Scroll} (owner: grant_hollis_vr), @{One-and-Only Awakening Stone} (owner: grant_hollis_vr), @{Blue Mana Flask} (owner: grant_hollis_vr), @{Golden Enchant Scroll} (owner: grant_hollis_vr)
- **Stationary Props (2):** @{System HUD Panel}, @{Ironfield Neural Dive Pod}
- **Zones (11):** `grant_bedroom_irl` (day_sunlit), `hollis_family_apartment` (day_sunlit), `st_jude_general_icu` (day_sunlit), `suncrest_arrival_plaza` (day_sunlit), `suncrest_gate_meadow` (day_sunlit), `suncrest_emerald_wilds` (day_sunlit), `vr_arena_flashback_2041` (day_sunlit), `rainy_alley_flashback_2041` (day_sunlit), `suncrest_forge_hall` (day_sunlit), `amberbrook_limestone_quarry` (day_sunlit) (+1 more)

## 2. Strictly Banned Action-Layer Words (Prevent Re-Audits)
- **Unvaulted Creatures (G09):** Zero bare nouns (wolf, wolves, tiger, tigers, serpent, serpents, snake, snakes, parrot, parrots, chicken, chickens, toad, toads, frog, frogs, peacock, peacocks, monkey, monkeys, ape, apes, hound, hounds, pig, pigs, boar, boars, rat, rats, crow, crows, lion, lions, bear, scorpion, scorpions, chimera, wyrm, leviathan) — always use `@{Entity Name}`.
- **Unvaulted Roles/Mobs (G10):** Zero bare titles/crowds (dean, vice-dean, chancellor, vice-chancellor, headmaster, principal, rector, provost, elder, grand elder, patriarch, matriarch, sovereign, emperor, empress, king, queen, prince, princess, duke, duchess, marquis, earl, viscount, baron, general, commander, captain, colonel, lieutenant, director, president, chairman, chief, doctor) + zero `figure`, `stranger`, `someone`, `crowd`, `two paces clear/apart`.
- **Sequential Motion (FREEZE_FRAME):** Zero `before fading`, `snaps into`, `turning into`, `entering briskly`, `in sudden alarm`, `smugly`, `nervously`, `thoughtfully`.
- **Similes / Quotes / Numbers:** Zero `like a`, `as if`, quotation marks, dialogue attributions (`says:`), RPG math (`+10%`), or skill names.
- **Policy Safe Swaps (audit-policy):** `anatomically correct hands` -> `cleanly rendered hand linework`; `anatomically correct` -> `cleanly rendered`; `naked eye` -> `unaided vision`; `naked` -> `unadorned`; `cocked his head` -> `tilted his head`; `cocked her head` -> `tilted her head`; `white powder` -> `crystalline quartz dust`; `powdered monster bones` -> `luminous blue mana crystals`; `venom glands` -> `mana cores`; `venomous` -> `shadow-elemental`; `15-year-old` -> `young noble`; `solemn altar framing` -> `solemn display framing`; `altar` -> `display dais`; `ducal bloodline` -> `ducal noble lineage`; `bare torso` -> `linen tunic`; `bare chest` -> `fitted linen tunic`

## 3. Mandatory <action_layer> Grammar (Pass Critics in 1 Run)
- **Hand Lock Directly Beside Weapon:** Always write `holding @{Weapon} in right hand` / `in left hand` / `with both gloved hands` in the SAME clause as `@{Weapon}` (never mention an injured `left arm` next to a right-hand weapon without saying `in right hand`).
- **Blunt Staves:** Never use `thrusts ... tip`, `tapered`, or `spear` on blunt quarterstaves; write `flat iron-capped end`.
- **Multi-Cast Separation:** If `CAST.length >= 3`, use `<lens>28mm wide multi-character ensemble framing</lens>` (never `two-shot`) with explicit horizontal anchors (`far left`, `center`, `far right`).
- **Wearable Medallions/Rings:** Write `wearing @{Medallion}` unless physically holding it out.
- **Grounded Postures:** Kneeling/collapsed scenes MUST use `35mm high-angle perspective looking down` + `grounded directly on floor`.
- **Lighting Lock:** Never write `night`, `stars`, `sunlit`, or `midnight-navy` (use `deep-navy`) against a conflicting zone lighting mode.

## 4. Storyteller Velocity Rules (Section E — Mandatory for `series_15`)
- **Conversational Recap Voice:** Narrate like an engaged human storyteller recapping a wild webtoon (2–3 crisp sentences <= 22w each; ZERO multi-title cast roll calls in one breath; ZERO dry treaty/legal walls).
- **Micro-Payoff Loop (Every 15–20 Scenes):** Land a concrete dopamine payoff (stolen skill, clever exploit, rival humiliated, tier breakthrough, or plot reversal) every 15–20 scenes; cap non-combat exposition/setup at <= 4 consecutive scenes.
- **EP01 Cold-Open Hook (Opt-In):** On EP01 ONLY, a 2–3 scene (~20s) premise-and-cheat hook is permitted before Minute 1 survival; EP02+ stay strictly linear.
- **Boss-Scoped COST_PAID:** Mandatory `COST_PAID` before `DECISIVE_STRIKE` on named bosses/rivals/leaders; crisp 3–6 scene breezy monster-farming sweeps are allowed between boss fights.
- **Visual Turnover:** Alternate shot scale/angle every 1–2 plates (wide -> tight 50mm/85mm reaction -> low-angle impact -> HUD punch) and compile with `--sfx --impact-motion`.
