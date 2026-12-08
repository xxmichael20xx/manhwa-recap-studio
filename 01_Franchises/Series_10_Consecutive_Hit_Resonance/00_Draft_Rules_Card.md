# Safe Drafting & Visual Grammar Card — My Academy Talent Crits 1,000% Every 5th Hit So 1-Mana Strikes Slay S-Ranks

> **Format:** `16:9` single-panel full-bleed | **Voice:** `en-GB-RyanNeural` (155 wpm)
> **Pacing Target:** **15s avg/scene (~38–40w/scene)** -> **120 scenes** per 30-min (`1,800s`) episode (`5` x 24-scene batches; `20` Wave-of-6 cycles; `480` plates / `80` waves per 4-ep 120-min Act). Use **8–10s rapid cuts** for combat, reveals & `<!-- CLIMAX_START -->`, and **16–20s holds** for dialogue, exposition & establishing narration.
> **Diagnostic Gate:** `12` plates (`2` complete Google Flow Waves of 6: `10` hardest combat/prop/creature/damage scenes + `2` HUD scenes).
> **RPG Contract:** `rpg_mechanics: true` -> HUD scenes MUST include `<hud_text>` matching `state_events.jsonl` (`LV`/`HP`/`MP`).

## 1. Approved Vault Tokens (Use ONLY These in CAST / PROPS / action_layer)
- **Characters (11):** @{Ronan Hale}, @{Gideon Sterling}, @{Chief Examiner Bramwell Cole}, @{Dean Isolde Mercer}, @{Freya Ashworth}, @{Lord Julian Mercer}, @{Quartermaster Garrett Vance}, @{Guild Captain Viktor Kade}, @{Vice-Commander Dorian Creed}, @{Commander Kaelen Vance}, @{Ironspire Vanguard Cadets}
- **Creatures (12):** @{E-Rank Alpha Dire Kobold}, @{Obsidian Gate Behemoth}, @{E-Rank Cave Crawler}, @{E-Rank Broodmother Crawler}, @{D-Rank Amber Swarm Drone}, @{D-Rank Obsidian Hive Sentinel}, @{C-Rank Basalt Stalker}, @{C-Rank Ash-Fang Wyvern}, @{B-Rank Abyssal Hound}, @{B-Rank Void-Carapace Tyrant}, @{B-Rank Void-Crystal Warden}, @{B-Rank Iron-Maw Rift Hound}
- **Handheld Items (8):** @{Arcane Fang Dagger} (owner: ronan_hale), @{Aegis Tortoise Bulwark Ring} (owner: gideon_sterling), @{Ashworth Silver Rapier} (owner: freya_ashworth), @{Ashworth Rune-Buckler} (owner: freya_ashworth), @{Vanguard Iron Greatsword} (owner: viktor_kade), @{Vanguard Siege Halberd} (owner: vice_commander_dorian_creed), @{Imperial Tier-C Solo Rift License} (owner: ronan_hale), @{Aegis Ironclad Bastion Shield} (owner: commander_kaelen_vance)
- **Stationary Props (3):** @{Obsidian Placement Golem}, @{System HUD Panel}, @{Crimson Suppression Stake}
- **Zones (13):** `astoria_placement_courtyard` (day_sunlit), `astoria_dueling_amphitheater` (day_sunlit), `sub_basement_trial_gate_04` (subterranean_sconce), `ashfall_frontier_gorge` (day_sunlit), `e_rank_crawler_caverns` (subterranean_crystal_cavern), `astoria_quartermaster_armory` (interior_forge_daylight), `d_rank_swarm_hive` (subterranean_amber_hive), `c_rank_magma_anomaly_chamber` (subterranean_magma_rift), `mirror_ward_arena` (cool_interior_mana), `b_rank_abyssal_rift` (subterranean_crystal_cavern) (+3 more)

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
