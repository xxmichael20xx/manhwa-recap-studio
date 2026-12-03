# Safe Drafting & Visual Grammar Card — The Billion-Year Sovereign: Reality Convergence

> **Format:** `9:16` single-panel full-bleed | **Voice:** `en-US-ChristopherNeural` (155 wpm)
> **Pacing Target:** **15s avg/scene (~38–40w/scene)** -> **120 scenes** per 30-min (`1,800s`) episode (`5` x 24-scene batches; `20` Wave-of-6 cycles; `480` plates / `80` waves per 4-ep 120-min Act). Use **8–10s rapid cuts** for combat, reveals & `<!-- CLIMAX_START -->`, and **16–20s holds** for dialogue, exposition & establishing narration.
> **Diagnostic Gate:** `12` plates (`2` complete Google Flow Waves of 6: `10` hardest combat/prop/creature/damage scenes + `2` HUD scenes).
> **RPG Contract:** `rpg_mechanics: false` -> NEVER emit `LV`/`HP`/`MP`/`EXP` stats; use world-native `<hud_text>` if needed.

## 1. Approved Vault Tokens (Use ONLY These in CAST / PROPS / action_layer)
- **Characters (19):** @{Lu Chen}, @{Wang Bao}, @{Gu Tianyu}, @{Jiang Qingxue}, @{Commander Han Feng}, @{Ye Xingchen}, @{Asura Blood Sovereign}, @{Chief Enforcer Gu Biao}, @{Mo Yufeng}, @{Chairman Gu}, @{Elder Gu Yan}, @{Grand Auctioneer Yan} (+7 more in vault/entities.json)
- **Creatures (3):** @{Spectral Blood Serpent}, @{Nether Behemoth}, @{Void Vanguard Beast}
- **Handheld Items (10):** @{Tactical Spirit Spectrometer}, @{Celestial Star Astrolabe}, @{Aluminium Baseball Bat}, @{Dark Charcoal Ceramic Tea Mug}, @{Bureau Tactical Alloy Longsword}, @{Convenience Store Grocery Bag}, @{Split Tactical Spirit Spectrometer}, @{Astral Gravity Seal} (owner: vanguard_envoy_xuan_ming), @{Astral Soul Beacon} (owner: vanguard_envoy_xuan_ming), @{Star-Court Imperial Scepter} (owner: three_thousand_star_emperor)
- **Stationary Props (16):** @{Gu Syndicate Custom Spirit Blade}, @{Heavenly Dao Simulator Interface}, @{Heaven-Earth Golden Stele}, @{Forged Primordial Token}, @{Crimson Hover-Sedan}, @{Blood-Ignition Spirit Pill}, @{Primordial Dust-Cleansing Qi Pill}, @{Nine-Serpent Slaughter Formation}, @{Aegis Tactical Hover-Tank}, @{Bureau Recon Drone}, @{Starfall Telemetry Relay Core}, @{Starfall Constellation Gunship}, @{Celestial Constellation Siege Pylon}, @{Shattered Constellation Crown}, @{Primordial Sovereign Decree Seal}, @{Astral Harvester Ark}
- **Zones (25):** `campus.willow_park` (night_floodlit), `troposphere.stele` (night_celestial), `campus.perimeter_gate` (night_floodlit), `starfall.penthouse` (interior_night), `stadium.clean_arena` (night_floodlit), `stadium.frosted_arena` (night_floodlit), `stadium.impact_crater` (night_floodlit), `dorm.402` (interior_night), `campus.pathway` (daylight), `pavilion.auction_hall` (interior_warm) (+15 more)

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
