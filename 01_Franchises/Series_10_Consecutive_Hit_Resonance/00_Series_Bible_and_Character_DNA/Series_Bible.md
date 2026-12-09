# 🎬 Series Bible: Consecutive Hit Resonance (`Series_10_Consecutive_Hit_Resonance`)

> **Series ID:** `series_10` (`Series_10_Consecutive_Hit_Resonance`)  
> **Code:** `FRAN-CHR-010`  
> **Canonical Title:** *My Academy Talent Crits 1,000% Every 5th Hit So 1-Mana Strikes Slay S-Ranks*  
> **Format:** 16:9 Full-Bleed Landscape (`1920x1080`)  
> **Release Cadence:** Discrete Act / Part Model (`(Part 1)`..`(Complete)`, $\ge 120$ mins (2h+) per Act feature; `30m/ep` for 4-ep Acts)  
> **Narrative Archetype:** Tactical Academy Duelist • Every-5th-Hit `1,000%` (`10x`) Upgradable Critical Burst • Solo RPG Gate Grinder  
> **Studio Core Standard:** Manhwa Recap Studio 8 Core Pillars, Grounded Codex Math (`00_Engine/05`), RPG Numeric-Sync (`C13` + `state_events.jsonl`), Smart/Reactive Protagonist, Zero Causal Skips

---

## 🏛️ 1. World Overview, Institutional Infrastructure & Causal Lore

### 1. The Aurelian Kingdom & The Royal Astoria Academy
Set in the high-magic **Aurelian Kingdom**, hunter education and national rift defense revolve around **Royal Astoria Academy**—a state-chartered fortress campus funded by Crown Rift Tithes (`40%` of all harvested dungeon monster cores from student trial gates go to the Royal Treasury) and aristocratic tuition (`50 gp` per semester, waived only for scholarship cadets who clear monthly core quotas).

### 2. Zero Causal Skips: How & Why Academy Apparatus Exists
Every institutional barrier, golem, and dungeon portal at Astoria has a concrete economic and arcane supply chain:
* **Obsidian Placement Golems:** Cast by the Imperial Artificer Guild from volcanic *Null-Basalt* quarried in the Ashfall Caldera and powered by standardized `D-Rank` monster cores (`5–8 gp` per unit) under a Crown Defense Grant. Why single-strike evaluation? Royal Vanguard doctrine prioritizes heavy alpha-strike mages and halberd knights capable of breaking monstrous charges in one opening blow; consequently, the golem's internal **Peak-Impact Crystal** measures only maximum instantaneous force inside a strict **1.0-second telemetry window**, then purges its buffer to `0` so examiners can sort 400 freshmen in under two hours.
* **Arena Barrier Pylons:** Brass-and-quartz perimeter pillars wired into Astoria's subterranean geothermal leyline cistern. Freshman rings project `C-Rank` containment shells (`4,000 HP` absorption threshold) and automatically trip an emergency ward-drop when structural integrity falls below `10%` to prevent lethal collateral damage during ranked spars.
* **Sub-Basement Dungeon Access Gates:** Naturally occurring dimensional rifts stabilized beneath Astoria's granite vaults using heavy iron-and-runestone *Gate Collars* leased from the Imperial Rift Authority (`250 gp` standard commercial license, subsidized under Astoria's cadet charter). Gates regenerate monster fauna every 72 hours from ambient rift density, functioning as controlled training and core-harvesting grounds.

### 3. Immediate Talent-Failure Lore (Why Ronan Was Graded F-Rank)
During Freshman Placement, 18-year-old scholarship cadet **Ronan Hale** (`Lv 1`) steps up to the **Obsidian Placement Golem**—an absolute, ancient royal artifact—and delivers a single strike with his `15 sp` iron-steel twin spell-daggers (`Arcane Fang Twin Daggers`). Because his awakened talent **`Relentless Resonance`** deals normal `100%` (`1.00x`) base damage on Hits `1–4` and only triggers its **`1,000%` (`10x`) Critical Burst** on every **5th consecutive hit**, his single permitted blow registers only `15 Units` against the `40-Unit` minimum threshold, so the artifact grades him `F-RANK`. Ronan accepts the grade, clashes briefly with `Lv 5` vanguard scion **Gideon Sterling**, and immediately takes his upgradable 5-hit critical engine into **RPG Trial Gates** (`EP01–EP04`) where continuous rapid strikes detonate `1,000%+` critical bursts on demand.

---

## ⚡ 2. Power System, Grounded Math & 5-Hit Upgradable Critical Codex

All progression, combat physics, and economic transactions strictly obey `00_Engine/05_Universal_Arithmetic_and_Economy_Codex.md` and `rpg_state_ledger.json` (`C13` + `state_events.jsonl` parity).

### 1. Grounded Economy & Gear Progression
* **Currency Standard:** `1 gp` (`£10,000`) = `100 sp` (`£100`) = `10,000 cp` (`£1`).
* **Monster Core Bounties:** `F-Rank` (`20–40 sp`), `E-Rank` (`1–2 gp`), `D-Rank` (`5–8 gp`), `C-Rank` (`25–40 gp`), `B-Rank` (`100–150 gp`), `A-Rank` (`500–800 gp`), `S-Rank` (`3,000–5,000 gp`).
* **Ronan's Starting Economics:** Scholarship orphan living on `50 sp/month` dorm stipend (`5 cp` bread, `15 sp` per standard iron spell-dagger, `25 sp` minor mana draught). Every solo dungeon clear directly funds better blade steel, stamina tonics, and independent rift permits.

### 2. Level Cap, EXP Curve & Absolute Durability Rule
* **Level Cap:** `Lv 100` (hard physiological ceiling). **Standard Human Baseline:** `10` per attribute. **Stat Growth:** `+3 stat points` per level up.
* **EXP Requirements:**
  * **Lv 1–10 (Cadet / Novice):** `500 -> 1,200 EXP/lvl` (`F-Rank Beast`: `30–50 EXP`; `E-Rank Beast`: `150–250 EXP`).
  * **Lv 11–25 (Vanguard / D-Rank):** `2,500 -> 6,000 EXP/lvl` (`D-Rank Boss`: `1,200 EXP`).
  * **Lv 26–50 (Elite / C–B Rank):** `12,000 -> 30,000 EXP/lvl`.
  * **Lv 51–75 (High Commander / A-Rank):** `60,000 -> 150,000 EXP/lvl` (`A-Rank Goliath`: `25,000 EXP`).
  * **Lv 76–100 (Sovereign / S-Rank):** `300,000 -> 1,000,000 EXP/lvl` (`S-Rank Calamity`: `150,000 EXP`).
* **Absolute Durability Rule:**
  $$\text{Effective Damage} = \max(0, \text{Incoming Strike Energy} - (\text{CON} \times \text{Density Factor}))$$
  When $\text{Attack} - \text{Defence} \le 0$, the strike inflicts **0 damage**. Ronan's priming hits (`1–4`) bounce harmlessly off armored shields or monster carapaces—merely incrementing his hit counter—until every **5th-hit `1,000%` (`10x`+) Critical Strike** blasts cleanly past the target's Defence threshold.

### 3. `Relentless Resonance` — Every 5th Hit `1,000%` (`10x`) Upgradable Critical Burst (Party-Safe, Target-Switch Safe)
Ronan pairs his innate talent **`Relentless Resonance`** (every **5th consecutive hit** triggers a **`1,000%` / `10x` Critical Strike** at Lv 1) with rapid twin spell-dagger slashes and a `1-MP Arcane Needle` cantrip (`14` base kinetic-mana force per needle, `60 MP` pool at Lv 1 rising with Intelligence/Spirit)—firing four cheap needles (`1, 2, 3, 4`) to prime his counter before detonating Hit #5 with a heavy dagger strike.
* **Exact Critical Formula (Lv 1 Baseline):**
  * Hits `1, 2, 3, 4` (`Priming Strikes`): `100%` (`1.00x` normal damage)
  * **Every 5th Hit (`Crit Trigger`):** **`1,000%` (`10.0x` Critical Damage)** (resets hit counter to `0/5` after detonating, immediately ready to cycle `1 -> 2 -> 3 -> 4 -> 5!`)
* **Three Upgradable Talent Paths (Unlocked via Level / Rank Milestones):**
  1. **Critical Multiplier Upgrade:** `1,000% (10x)` (Act I start) → `1,500% (15x)` (Act I Boss / EP04) → `2,500% (25x)` (Act II–IV) → `5,000% (50x)` (Act V Zenith).
  2. **Hit Threshold Reduction:** Every **5th hit** (Act I) → **4th hit** (Act II / EP07–08) → **3rd hit** (Act III–IV / EP09–15) → **2nd hit** (Act V Zenith / EP16–18).
  3. **Decay Window Extension:** **`3.0 seconds`** (Tier 1–2 / Act I `EP01–04`) → **`6.0 seconds`** (Tier 3–4 / Act II–IV `EP07–15`) → **`Permanent (Never Decays)`** (Tier 5 Sovereign Zenith / Act V `EP16–18`, immune to idle timeout—only clean parries/whiffs apply until mastered).
* **Canonical Tier Progression Lock:**
  * **Tier 1 (Act I Start / `EP01–03`):** Every **5th hit** | **`1,000%` (`10x`) Crit** | **`3.0s` decay**
  * **Tier 2 (Act I Boss / `EP04`):** Every **5th hit** | **`1,500%` (`15x`) Crit** | **`3.0s` decay**
  * **Tier 3 (Act II / `EP07–08`):** Every **4th hit** | **`2,500%` (`25x`) Crit** | **`6.0s` decay**
  * **Tier 4 (Act III–IV / `EP09–15`):** Every **3rd hit** | **`2,500%` (`25x`) Crit** | **`6.0s` decay**
  * **Tier 5 (Act V Zenith / `EP16–18`):** Every **2nd hit** | **`5,000%` (`50x`) Crit** | **Permanent (`Never Decays`)**
* **Party-Safe & Target-Switch Safe:**
  1. **Repeatable Cycle:** Every Nth landed hit fires the Critical Burst with no daily limit—only mana endurance and the active decay window (`3.0s` → `6.0s` → Permanent) govern how fast Ronan cycles Crits.
  2. **Party-Safe:** Allied strikes, heals, or buffs **do NOT break or dilute** Ronan's hit counter.
  3. **Target-Switch Safe:** Switching targets mid-cycle in a multi-mob swarm Gate **does NOT reset** his count, allowing Ronan to bank priming hits on fodder mobs and drop the Critical Burst directly onto an Alpha Boss.
  4. **Reset Conditions & Shield Durability (Absolute Contact Rule):** **Blocks AND parries STILL count as landed hits and detonate the Critical Burst**—contact transfers the full `1,000%–5,000%` kinetic shockwave directly into the defender's shield, weapon, and arms:
     * **Gear Durability Lock:** `C-Rank` shields (`100` Durability) **shatter on 1st `1,500%` Crit** (never surviving 2 crits); `B-Rank` shields (`250` Durability) crack on 1st `1,500%` Crit and shatter on 2nd (or 1st `2,500%` Crit); `A-Rank+` shields (`500+` Durability) require `2,500%–5,000%` Crits to break.
     * Only **a complete whiff into empty air (zero contact)** or **letting the active decay window expire (`3.0s` in Act I, `6.0s` in Act II–IV, never expires at Tier 5 Permanent)** resets the active hit counter to `0`.

### 4. RPG Numeric-Sync (`C13` + `state_events.jsonl` + `rpg_state_ledger.json`)
* **State Ledger Parity:** Every episode tracks Ronan's exact `Level`, `EXP`, `HP/MP`, `STR/AGI/INT/VIT`, `Stack Count`, `Silver/Gold`, and `64-Slot Inventory` in `rpg_state_ledger.json` and per-episode `state_events.jsonl` logs.
* **C13 Gate Enforcement:** Any numeric stat, skill level, stack multiplier, or HP/MP value spoken in `<narrative_sync>` MUST match `<action_layer>` and `state_events.jsonl` bit-for-bit (`audit-matrix.js` Gate `C13`).
* **HUD Spec:** Public Academy telemetry uses frost-white/silver-blue glass panels; Ronan's private resonance tracker (`@{System HUD Panel}`) is a translucent obsidian-black frame with glowing crimson-gold resonance borders.

---

## 👥 3. Narrative & Protagonist Invariants (Non-Negotiable)

1. **No Hidden Powers:** Ronan fights openly, announces his combo mechanics when pressed by faculty, and refuses to sandbag for dramatic convenience.
2. **Smart & Reactive MC (Banned Nonchalant):** Zero hands-in-pockets stoicism or deadpan boredom. Ronan tracks enemy shield recovery cycles, reads shoulder tells to anticipate parries, sweats under mana strain, and visibly pivots tactics when opponents counter his chain.
3. **Solo Grinding Bias (Even Though Party-Safe):** Although `Relentless Resonance` is party-safe, Ronan prefers clearing Academy trial gates and frontier rifts **solo by default** so he retains `100%` of monster EXP and `100%` of core bounties without splitting loot. Temporary alliances happen only under mandatory multi-squad exam rules or city-wide breach containment.
4. **Normal-IQ World (~70% Smart / ~30% Plausible Initial Underestimation):** After Act I's Gate clears and Gideon's shield-break, examiners and rivals adapt rationally in Act II. Opponents deploy **parry-bucklers, blink-evasion boots, decoy golems, and AoE denial zones** to force a miss or stall him past `3.0 seconds`.

---

## 📜 4. Complete Unified Entity & Zone Roster (Stage 1 Vault)

### Characters, Rivals & Bosses
* **`@{Ronan Hale}`** — 18-year-old tactical duelist; lean athletic build, sharp dark-grey eyes, tousled black hair, wearing a **fitted midnight-blue Astoria Academy combat uniform** with silver cuff piping and dual hip sheaths. Smart, alert, expressive under pressure.
* **`@{Gideon Sterling}`** — 19-year-old Lv 5 Noble Vanguard Scion; broad-shouldered, platinum-blond hair, crimson-trimmed white noble coat, wielding an emerald **Aegis Tortoise Bulwark Ring**. Overconfident initially, later adopts reactive counter-shield tactics.
* **`@{Chief Examiner Bramwell Cole}`** — 42-year-old veteran Imperial Battlemage; stern silver-templed hair, slate-and-gold examiner coat. Follows Army single-strike quota strictly until seeing Ronan's telemetry, then swiftly recalibrates Academy combat brackets.
* **`@{Dean Isolde Mercer}`** — 50-year-old 6th-Circle Grand Archmage of Astoria; composed aristocratic bearing, deep indigo-and-gold chancellor robes. Protects Ronan's solo rift access from noble interference in exchange for Crown-shared dungeon telemetry.
* **`@{Freya Ashworth}`** — 18-year-old `Lv 18` Noble Aegis-Fencer of House Ashworth (`AGI 31 | STR 18 | VIT 20`, Act II); sleek silver-white hair, rapier-and-buckler fencing stance. Possesses **`Slip-Step Reflex`** (`B-Rank` Evasion Talent: `0.3s` lateral dodge burst at `+25%` sidestep speed, `1.5s` cooldown) to force whiffs past Ronan's `3.0s` window—though her `C-Rank` rune-buckler shatters if forced into a flat block on Hit #5.
* **`@{Lord Julian Mercer}`** — 21-year-old Third-Year Student Council Commander (Act II); calculating noble tactician using mirror-decoy constructs and evasion wards to force missed swings.
* **`@{E-Rank Alpha Dire Kobold}`** — Act I (`EP01`) E-Rank Gate 04 Alpha Boss (`Lv 7`); hulking scarred subterranean alpha kobold warchief with iron-plated pauldrons, glowing amber eyes, and a jagged iron cleaver.
* **`@{Quartermaster Garrett Vance}`** — 48-year-old veteran Royal Astoria Academy Armory Quartermaster (`EP02`); broad sturdy build, short salt-and-pepper hair, clipped beard, eyebrow scar, heavy dark-brown leather apron over slate-grey tunic. Issues replacement academy uniforms, sharpens blades, sells stamina tonics, and logs Gate core bounties.
* **`@{E-Rank Cave Crawler}`** — Act I (`EP02`) Deep E-Rank Cavern Pack Predator (`Lv 4–5`); 1.4-meter six-legged slate-purple chitinous insectoid crawler with glowing violet compound eyes and twin curved obsidian fore-mandibles.
* **`@{E-Rank Broodmother Crawler}`** — Act I (`EP02`) Deep E-Rank Cavern Nest Boss (`Lv 9`); towering 3.2-meter obsidian-indigo armored chitinous broodmother with glowing violet dorsal spine crystals, six articulated legs, and twin serrated obsidian scythe-forelimbs.
* **`@{D-Rank Amber Swarm Drone}`** — Act I (`EP03`) D-Rank Swarm Gate Pack Stalker (`Lv 10–11`); fast 1.2-meter crouched amber-and-onyx chitinous swarm stalker with glowing compound amber eyes and paired curved amber-edged obsidian scythe-claws.
* **`@{D-Rank Obsidian Hive Sentinel}`** — Act I (`EP03`) D-Rank Swarm Hive Alpha Juggernaut (`Lv 14`); hulking 3.0-meter bronze-and-obsidian heavily plated D-Rank swarm juggernaut with glowing amber-crimson eyes, thick horned obsidian crest, and massive plated chitin shield-forelimbs.
* **`@{Obsidian Gate Behemoth}`** — Act I (`EP04`) Sabotaged C-Rank Gate Boss (`Lv 24` Anomaly); hulking volcanic-plate quadruped with glowing crimson magma fissures and rhythmic slam shockwaves designed to zone melee duelists past `3.0s`.
* **`@{C-Rank Basalt Stalker}`** — Act II (`EP06`) Ashfall Frontier Gorge Pack Predator (`Lv 18–19`); 1.6-meter quadrupedal dark-basalt hound-like rift beast with jagged obsidian dorsal ridges, glowing ember-orange eyes, and razor slate foreclaws.
* **`@{C-Rank Ash-Fang Wyvern}`** — Act II (`EP06`) Ashfall Frontier Gorge Rift Boss (`Lv 22`); 3.8-meter winged volcanic-scale drake with overlapping charcoal-basalt armor plates, glowing crimson throat vents, and twin curved ash-white horn fangs.
* **`@{B-Rank Abyssal Hound}`** — Act II (`EP07`) B-Rank Abyssal Rift Pack Predator (`Lv 25–26`); 1.8-meter quadrupedal obsidian-and-violet chitinous hound with jagged glowing violet crystal dorsal spines, glowing magenta-violet eyes, and razor-edged obsidian foreclaws.
* **`@{B-Rank Void-Carapace Tyrant}`** — Act II (`EP07`) B-Rank Abyssal Rift Boss (`Lv 29`); towering 3.6-meter hulking bipedal obsidian-and-violet void-carapace juggernaut with twin curved amethyst shoulder horns, glowing violet chest core fissure, and a single massive jagged void-obsidian cleaver in its right claw.
* **`@{Guild Captain Viktor Kade}`** — Act II (`EP07`) Iron-Vanguard Hunter Guild Claim-Jumper Captain (`Lv 24`); 34-year-old tall broad-shouldered veteran with a diagonal cheek scar, slicked-back steel-grey hair, and a crimson-and-gunmetal plated guild coat over dark-iron brigandine.
* **`@{Vice-Commander Dorian Creed}`** — Act II (`EP08`) Iron-Vanguard Hunter Guild Pursuit Vice-Commander (`Lv 28`); 38-year-old tall muscular veteran with a jagged vertical scar across his right brow, silver-streaked slate hair, and a slate-and-crimson commander cloak over gunmetal half-plate armor.
* **`@{B-Rank Void-Crystal Warden}`** — Act II (`EP08`) Deep Frontier B-Rank Crystal Rift Boss (`Lv 31`); towering 3.2-meter bipedal obsidian-and-indigo crystal sentinel beast with jagged glowing violet crystal shoulder spires, cracked glowing indigo chest core, and bare empty four-fingered clawed stone gauntlets.
* **`@{Commander Kaelen Vance}`** — Act III (`EP09`) Ironspire Academy Vanguard Captain (`Lv 30`); 21-year-old tall broad-shouldered knight with cropped dark-iron hair, sharp amber eyes, short diagonal chin scar, wearing heavy charcoal-and-crimson Ironspire Academy half-plate armor over dark-steel gambeson.
* **`@{Ironspire Vanguard Cadets}`** — Act III (`EP09`) pair of Ironspire Academy flanker cadets in matching charcoal-and-crimson combat tunics and dark-iron pauldrons.
* **`@{B-Rank Iron-Maw Rift Hound}`** — Act III (`EP09`) 1.9-meter quadrupedal gunmetal-and-obsidian armored rift hound beast with steel-plated jaws, glowing amber-crimson eyes, and interlocking dark-iron dorsal spine plates.
* **`@{Mirror Puppet Construct}`** — Act III (`EP10`) sleek faceless mirrored-silver humanoid illusion construct with articulated dark bronze-brown mechanical joints, glowing cyan core fissures across chest and spine, wielding a single curved silver short blade in its left hand.
* **`@{Tactician Cassian Vale}`** — Act III (`EP10`) Valenspire Academy Quarterfinal Captain (`Lv 31`); tall slender illusion-ward strategist with cropped platinum-ash hair, sharp amber-gold eyes, wearing a tailored gold-and-ivory Valenspire Academy tactical coat with slate-silver piping.
* **`@{B-Rank Prism-Shard Golem}`** — Act III (`EP10`) Mirror-Ward Arena live B-Rank rift trap boss (`Lv 32`); towering 3.4-meter hulking bipedal obsidian-and-faceted-cyan-crystal rift golem with jagged crystalline shoulder plates, glowing cyan prismatic chest core, and bare empty stone-and-crystal gauntlets.
* **`@{B-Rank Molten-Carapace Juggernaut}`** — Act III (`EP11`) Semifinal Live Rift Gauntlet tank boss (`Lv 33`); towering 3.6-meter hulking bipedal volcanic-obsidian carapace juggernaut with layered basalt shell plates glowing with molten orange-crimson magma seams, horned armored ram-skull head with molten-amber eyes, and bare empty four-fingered magma-crusted basalt gauntlets.
* **`@{A-Rank Saber-Fang Rift Stalker}`** — Act III (`EP11`) Semifinal Live Rift Gauntlet apex predator boss (`Lv 37`); sleek terrifying 3.0-meter quadrupedal dark-obsidian-and-crimson-violet feline-drake apex stalker with overlapping razor-slate scales, curved glowing crimson-white saber fangs, glowing violet slit eyes, jagged crimson-edged dorsal spine ridge, whip-like bladed tail, and four razor-clawed obsidian limbs.
* **`@{Captain Soren Valen}`** — Act III (`EP11`) Solaris Academy Semifinal Captain (`Lv 32`); tall athletic academy vanguard captain with windswept burnished-bronze hair, sharp steel-blue eyes, short diagonal jaw scar, wearing a crisp cream-and-crimson-gold Solaris Academy combat surcoat over charcoal steel breastplate and crimson shoulder mantle.
* **`@{Champion Valerius Thorne}`** — Act III (`EP12`) Imperial Citadel A-Rank Deflection-Plate Champion (`Lv 38`); tall imposing broad-shouldered Imperial Vanguard champion with swept-back silver-gold hair, piercing ice-amber eyes, wearing articulated white-ivory-and-obsidian A-Rank Deflection Plate armor inlaid with glowing gold hexagonal kinetic-deflection seams and a royal-crimson-lined white cape.

### Signature Props & Apparatus
* **`@{Arcane Fang Twin Daggers}`** — Matched pair of slender dark-steel short spell-daggers with runic fullers emitting crisp crimson-gold resonance trails as 5-hit Crit stacks charge.
* **`@{Obsidian Placement Golem}`** — 3-meter Null-Basalt statue with a recessed chestplate **1-Second Peak-Impact Crystal** that flashes rank glyphs and resets to zero between blows.
* **`@{Aegis Tortoise Bulwark Ring}`** — Gold-and-emerald `C-Rank` heirloom signet projecting hexagonal defensive barrier facets.
* **`@{System HUD Panel}`** — Translucent obsidian-black holographic RPG system window frame with glowing crimson-gold resonance circuit borders and geometric corner brackets.
* **`@{Ashworth Silver Rapier}`** — Slender forged silver-steel dueling rapier with swept filigree basket guard, glowing ice-blue mana fuller along the spine, charcoal leather-wrapped grip, and rounded silver pommel wielded by `@{Freya Ashworth}`.
* **`@{Ashworth Rune-Buckler}`** — Compact 38-centimeter circular forged charcoal-and-silver steel parry buckler etched with concentric ice-blue deflection runes and central raised steel boss wielded by `@{Freya Ashworth}`.
* **`@{Spatial Blink Stone}`** — Faceted cyan-and-obsidian octagonal runestone pylon node set on a low carved silver-slate pedestal inside the Mirror-Ward Arena, pulsing with geometric spatial-displacement rings.
* **`@{Vanguard Iron Greatsword}`** — Heavy gunmetal-and-crimson notched iron greatsword with a spiked dark-iron crossguard and dark leather-wrapped two-handed grip wielded by `@{Guild Captain Viktor Kade}`.
* **`@{Crimson Suppression Stake}`** — 1.8-meter octagonal dark-iron imperial containment pylon stake etched with glowing crimson barrier runes and a pointed basalt-piercing tip.
* **`@{Vanguard Siege Halberd}`** — Heavy gunmetal-and-crimson polearm siege halberd with crescent axe blade, needle-sharp top spike, and dark iron-bound shaft wielded by `@{Vice-Commander Dorian Creed}`.
* **`@{Imperial Tier-C Solo Rift License}`** — Rectangular brushed-gold-and-obsidian imperial metal crest plaque embossed with a winged sword-and-rift emblem awarded to `@{Ronan Hale}` upon turning in his Frontier Writ telemetry.
* **`@{Aegis Ironclad Bastion Shield}`** — Towering rectangular dark-iron-and-crimson heavy tower shield inlaid with hexagonal silver-steel deflection plates and glowing amber rune rivets wielded by `@{Commander Kaelen Vance}`.
* **`@{Prism Scepter of Refraction}`** — Slender gilded-steel-and-obsidian tactician scepter topped with an octagonal faceted glowing cyan prism crystal, wielded by `@{Tactician Cassian Vale}` to project mirror-decoy wards.
* **`@{Aegis Deflection War-Glaive}`** — Forged 2.1-meter white-gold-and-obsidian Imperial war-glaive featuring a single sweeping curved ivory-silver blade with a glowing gold hexagonal kinetic-rune fuller and angled deflection cross-collar, wielded by `@{Champion Valerius Thorne}`.
* **`@{Imperial Tier-B Solo Rift License}`** — Hexagonal brushed-platinum-and-obsidian Imperial metal crest medallion plaque inlaid with a raised crimson-ruby crown-and-crossed-daggers emblem (`1,000 gp` value) awarded to `@{Ronan Hale}` upon winning the Tri-Academy Gauntlet Finals.

### Core Zones
* **`astoria_placement_courtyard`** (`Astoria Placement Courtyard`) — Daylight white-limestone plaza with twin runic obelisks and rowed obsidian placement golems.
* **`astoria_dueling_amphitheater`** (`Astoria Dueling Amphitheater`) — Sunken circular granite dueling ring ringed by brass-and-quartz barrier pylons under open daylight.
* **`mirror_ward_arena`** (`Mirror-Ward Arena`) — Closed octagonal silver-slate and mirrored-quartz dueling chamber ringed by runescribed spatial evasion pylons and elevated Student Council observation balconies, lit by cool overhead mana chandeliers and pale dawn skylight slits.
* **`sub_basement_trial_gate_04`** (`Sub-Basement Trial Vault`) — Torch-lit subterranean stone vault housing heavy iron-collared E/D/C-Rank rift portals.
* **`e_rank_crawler_caverns`** (`E-Rank Crawler Caverns`) — Bioluminescent subterranean limestone-and-obsidian rift cavern lit by glowing violet mana crystal veins, slick damp slate ledges, and jagged stalagmites.
* **`astoria_quartermaster_armory`** (`Astoria Quartermaster Armory`) — Vaulted stone-and-oak Academy quartermaster hall lit by warm forge hearths and sunlit clerestory windows, lined with steel dagger racks, tonic shelves, and folded replacement uniforms.
* **`d_rank_swarm_hive`** (`D-Rank Swarm Hive Chamber`) — Vast subterranean amber-resin and obsidian honeycomb hive cavern illuminated by glowing molten-amber brood cells, hexagonal dark-basalt pillars, and hardened chitinous floor ridges.
* **`c_rank_magma_anomaly_chamber`** (`C-Rank Magma Anomaly Chamber`) — Cavernous subterranean obsidian-and-basalt volcanic rift chamber cracked by glowing crimson magma fissures and shattered runestone pillars.
* **`ashfall_frontier_gorge`** (`Ashfall Frontier Gorge`) — Craggy volcanic basalt rift canyon for sabotaged/frontier boss hunts.
* **`b_rank_abyssal_rift`** (`B-Rank Abyssal Rift`) — Subterranean deep-violet rift cavern ringed by jagged obsidian spires, crackling violet mana fissures, and shattered basalt bridge ledges.
* **`b_rank_crystal_rift_depths`** (`B-Rank Crystal Rift Depths`) — Deep subterranean B-Rank crystal rift cavern lined with towering jagged obsidian pillars, glowing violet-indigo crystal veins overhead, and fractured basalt bridge platforms.
* **`imperial_frontier_registry`** (`Imperial Frontier Registry`) — Grand high-ceilinged marble-and-brass Imperial Frontier Registry hall with stone tribunal counters and tall arched clerestory windows framing Astoria's distant sunlit spires.
* **`tri_academy_frontier_colosseum`** (`Tri-Academy Frontier Colosseum`) — Grand open-air circular basalt-and-limestone tournament arena ringed by glowing brass-and-quartz arcane barrier pylons, stepped stone spectator tiers, and three tall blank heraldic academy banners in indigo, crimson, and gold under crisp overcast daylight.
* **`crimson_conduit_abyss`** (`Crimson Conduit Abyss`) — Subterranean multi-boss Semifinal Live Rift Gauntlet chamber beneath the shattered Mirror-Ward Arena conduit, featuring a vast walkable cracked dark-basalt bridge-plaza ringed by jagged volcanic-obsidian spires, pulsing crimson-violet abyssal rift conduits, and glowing magma-crimson floor fractures.
* **`imperial_crown_finals_ring`** (`Imperial Crown Finals Ring`) — Elevated open-air polished white-marble-and-obsidian circular Imperial championship ring rising above the colosseum shaft, ringed by carved gold-and-quartz resonance obelisks, a royal marble tribunal pavilion with crimson-and-gold canopies, and sunlit Astoria limestone spires under bright cobalt daylight.

---

## 🗺️ 5. Master Multi-Episode Arc Roadmap (18 Episodes • 5 Discrete Acts)

> **Act 1 Production Lock:** `EP01–EP04` (144 scenes/episode, 2 major plot turns/episode) is locked as a **Pure RPG Gate Grind** (`F-Rank Obelisk -> Lv 5 Gideon Clash -> E-Rank Gate 04 Alpha Boss -> Deep E-Rank Lv 3->8 Grind -> D-Rank Swarm Gate -> Sabotaged C-Rank Gate & Obsidian Gate Behemoth`). Sanctioned **Academy Duels** (Freya Ashworth & Lord Julian Mercer) move to **Act 2**.

```mermaid
flowchart TD
    Act1["Part 1 / Act I: Pure RPG Gate Grind (EP01–EP04)"] --> Act2["Part 2 / Act II: Frontier Rift Grind & Instant-Stack Mastery (EP06–EP08)"]
    Act2 --> Act3["Part 3 / Act III: Inter-Academy Gauntlet & Tier-2 Resonance (EP09–EP12)"]
    Act3 --> Act4["Part 4 / Act IV: The Crimson Breach & A-Rank Siege (EP13–EP15)"]
    Act4 --> Act5["Part 5 / Act V: Sovereign Calamity & Resonance Zenith (EP16–EP18)"]
```

### Part 1 / Act I: Pure RPG Gate Grind (`EP01 – EP04` | 144 Scenes/Ep • 2 Turns/Ep | Target: ~60–75m Feature)
* **EP01: The F-Rank Obelisk, Lv 5 Clash & E-Rank Gate 04 Alpha Boss**  
  *Turn 1 (Obelisk & Lv 5 Gideon Clash):* Ronan's single dagger strike logs `15 Units` on the Astoria Obsidian Golem before its 1.0-second crystal wipes to zero. Assigned `F-Rank`, he clashes briefly with `Lv 5` vanguard scion **Gideon Sterling**—firing rapid `1-MP Arcane Needles` to stack hits `1–4` and detonating every **5th-hit `1,000%` (`10x`) Critical Strike** to shatter Gideon's `Aegis Tortoise` guard before Chief Examiner Bramwell Cole halts the bout and logs his telemetry.  
  *Turn 2 (E-Rank Gate 04 Alpha Boss):* Granted solo access to **Sub-Basement Trial Vault**, Ronan enters alone to keep `100%` EXP/cores, chains 5-hit `1,000%` Critical Bursts across kobold sentries (`Lv 1 -> Lv 3`), and carries primed hits `1–4` straight onto the **E-Rank Alpha Dire Kobold**, shattering its armor and finishing it with repeated `10x` Crits.
* **EP02: Deep E-Rank Gate Grind (`Lv 3 -> Lv 8`)**  
  *Turn 1 (Sustained Solo Grind & Mana Pacing):* Ronan pushes into the deeper E-Rank Gate 04 sectors, managing his `60–110 MP` ceiling with `1-MP Arcane Needles` (`1-2-3-4 -> 5th-Hit Crit!`), harvesting `E-Rank` monster cores (`1–2 gp` each), and leveling from **Lv 3 to Lv 6** while logging every stat allocation in `state_events.jsonl`.  
  *Turn 2 (Elite Pack Clear & Gear Upgrade):* Clearing a multi-wave cave-crawler nest without dropping his `3.0s` timer, Ronan hits **Lv 8** and returns to Astoria's quartermaster to upgrade his twin spell-dagger edges and stock stamina tonics.
* **EP03: The D-Rank Swarm Gate (`Target-Switch-Safe Crit Mastery`)**  
  *Turn 1 (Swarm Gate Entry):* With Dean Isolde Mercer's endorsement, Ronan enters a high-density **D-Rank Swarm Gate** where dozens of chitinous swarmers attack simultaneously to overwhelm soloists.  
  *Turn 2 (Target-Switch-Safe 5th-Hit Crit Chain):* Proving that switching targets does **not** break `Relentless Resonance`, Ronan lands hits `1–4` across fodder swarmers and detonates his `1,000%` 5th-hit Critical Bursts directly into armored D-Rank elites to clear the swarm core.
* **EP04: Sabotaged C-Rank Gate & The Obsidian Gate Behemoth**  
  *Turn 1 (Gate Collar Sabotage):* A rival noble faction bribes a corrupt rift clerk to falsify the Gate Collar reading on Trial Gate 07, sealing Ronan inside an unstable **C-Rank Anomaly Chamber**.  
  *Turn 2 (Obsidian Gate Behemoth & First Crit Upgrade):* Trapped with the **Lv 24 Obsidian Gate Behemoth**, whose radial slam shockwaves knock him back every `2.2 seconds`, Ronan weaves mid-air `1-MP Arcane Needles` *while tumbling* to keep his hit counter alive past `3.0s`, unlocks his first talent upgrade (**`1,000% -> 1,500%` Critical Multiplier**), and shatters the Behemoth's magma core to force the gate open.

### Part 2 / Act II: Frontier Rift Grind & Instant-Stack Mastery (`EP05 – EP08` | Target: ~120m Feature (`30m/ep` • `120 scenes/ep`))
* **EP05 (The Buckler Parry Duel):** Top freshman duelist **Freya Ashworth** (`Lv 18`, `AGI 31`, **`Slip-Step Reflex`**) studies Ronan's Gate telemetry and uses lateral dodge bursts to force early whiffs (`4/5 -> 0/5` max once)—forcing Ronan to cover her exit angles with off-beat `1-MP Arcane Needles` and pin her into a flat buckler block where Hit #5's `1,500%` crit visibly cracks and shatters her rune-buckler. Lord Julian Mercer serves a 12-hour Emergency Seeding Decree for Round Two.
* **EP06 (The Ashfall Rift Grind & Split-Needle Volley):** Dean Isolde Mercer overrides Julian's decree using the House Sterling bribery docket and dispatches Ronan under an emergency Crown Frontier Writ to the **Ashfall Frontier Gorge** (`C-Rank` wild rift) for pure solo field-grinding. Leaving his off-hand dagger at the Armory so his left palm stays completely free for rapid casting, Ronan fights with a single right-hand `@{Arcane Fang Dagger}`. Facing fast **C-Rank Basalt Stalkers** (`Lv 18–19`) and the heavily armored **C-Rank Ash-Fang Wyvern** (`Lv 22`), Ronan invents **Split-Needle Volley**—firing 4 staggered `1-MP Arcane Needles` in a single `<0.5s` burst (`1-2-3-4` instantly) so every dagger strike lands directly on Hit #5's **`1,500%` (`15x`) Critical Strike**!
* **EP07 (The B-Rank Abyssal Breach & Hunter Guild Ambush):** Trapped between the crimson suppression net sealing `ashfall_frontier_gorge` and the roaring B-Rank Rift Fissure, Ronan dives into the **B-Rank Abyssal Rift** (`b_rank_abyssal_rift`), chains **Split-Needle Volley** (`100%` mastery) against **B-Rank Abyssal Hounds** (`Lv 25–26`) and the **B-Rank Void-Carapace Tyrant** (`Lv 29`) to ascend to **Tier 3 Relentless Resonance (`Every 4th hit | 2,500% / 25x Crit | 6.0s decay`)**, then breaks back out to shatter the suppression stakes and crush **Guild Captain Viktor Kade**'s Iron-Vanguard claim-jumper ambush.
* **EP08 (Deep Frontier B-Rank Breach & Imperial License):** Pushing deeper into B-Rank Frontier Rifts and turning in his Frontier Writ telemetry, Ronan consolidates Tier 3 Resonance and claims an Imperial **Tier-C Solo Rift License**.

### Part 3 / Act III: Inter-Academy Gauntlet (`EP09 – EP12` | Target: `>= 120m` Feature (`30m/ep` • `120 scenes/ep`))
* **EP09 (Tri-Academy Gauntlet Opening & Party-Safe Resonance — `Lv.25 -> Lv.28`):** Astoria deploys its mandatory 3-person bracket team (**Ronan Hale**, **Freya Ashworth**, **Gideon Sterling**) into the **Tri-Academy Frontier Colosseum** against Ironspire Academy's A-Rank-backed vanguard squad (`@{Commander Kaelen Vance}`, `Lv.30` tower-shield captain + `@{Aegis Ironclad Bastion Shield}`, `B/A-Rank` deflection plate). Proving **`Relentless Resonance` is 100% party-safe**, Freya and Gideon pin flanking casters without breaking Ronan's `4-hit` counter while Ronan banks Split-Needle Volley hits across summoned rift hounds and drops `2,500%` (`25x`) Crits straight onto Kaelen's bastion plate.
* **EP10 (Mirror-Construct Quarterfinal & Rift Trap — `Lv.28 -> Lv.31`):** Rival academy tacticians deploy illusionary mirror-decoys and blinking wards inside a live B-Rank arena sector to force empty-air whiffs; Ronan maps real contact telemetry via `1-MP Arcane Needles` and shatters the arena anchor.
* **EP11 (Semifinal Live Rift Gauntlet & Tier 4 Unlock — `Lv.31 -> Lv.34`):** Trapped in a synchronized multi-boss B/A-Rank Rift Gauntlet where rival squads collapse, Ronan pushes his Split-Needle Volley cadence to its physiological peak and unlocks **Tier 4 Relentless Resonance (`Every 3rd hit | 2,500% (25x) Crit | 6.0s decay`)**.
* **EP12 (Tri-Academy Finals & Tier-B Solo Rift License — `Lv.34 -> Lv.38`):** Using **Tier 4 (`Every 3rd hit`)** Crits to shatter `A-Rank` deflection plate in front of Imperial examiners, Astoria claims the Tri-Academy Gauntlet crown and Ronan earns an **Imperial Tier-B Solo Rift License (`1,000 gp` value)** ahead of Act IV's A-Rank Crimson Breach.

### Part 4 / Act IV: The Crimson Breach & A-Rank Siege (`EP13 – EP15` | Target: ~70–85m Feature)
* **EP13–EP15:** An unscheduled **A-Rank Crimson Breach** erupts in the **Ashfall Frontier Gorge**. While Guild regiments hold the perimeter cordon, Ronan solo-flanks a `Lv 58` **Ash-Drake Goliath** (`25,000 EXP` class), chaining rapid **Tier 4 (`Every 3rd hit | 2,500% Crit | 6.0s decay`)** bursts to neutralize the breach core before city walls fall.

### Part 5 / Act V: Sovereign Calamity & Resonance Zenith (`EP16 – EP18` | Target: ~80–100m Feature)
* **EP16–EP18:** The mastermind behind the Rift Collar sabotage triggers an **S-Rank Abyssal Calamity** led by **Dread-Knight Vaelor** (`Lv 78`, parry-capable sovereign). Ascending past `Lv 70`, Ronan unlocks **Tier 5 Sovereign Zenith (`Every 2nd hit | 5,000% (50x) Crit | Permanent — Never Decays`)** and bridges parry recovery frames with `1-MP Arcane Needles` to sever the S-Rank Boss core.

---

## ⚖️ 6. Production Pacing & Visual Consistency Rules (`EP01`+)

1. **Dynamic Pulse Pacing:** Target `120` scenes per episode (`5 x 24-scene` batches, `15s` avg/scene, `~38–40` words per scene; `8–10s` rapid combat cuts & `16–20s` dialogue/establishing holds; `>= 30m` `.srt` runtime for 4-ep Acts) with `2` major plot turns per episode, driven by active tactical exchanges, clean causality explanations, and physical stakes—zero static dummy-whacking loops.
2. **Strict Prop & Weapon Parity:** Keep Ronan's visual silhouette locked to `@{Arcane Fang Twin Daggers}` and `1-MP Arcane Needles` (crimson-gold spark trails) without spawning unvaulted trinkets.
3. **16:9 Single-Panel Full-Bleed:** Zero split panels, zero comic strips, zero duplicated character tokens, and zero nonchalant hands-in-pockets posing.

---

## 🎨 7. Studio & Google Flow Master Directives (SSOT)

<!-- STUDIO_BIBLE_DIRECTIVES_START
{
  "styleName": "Consecutive Hit Resonance (Royal Astoria Magic Academy)",
  "format": "16:9",
  "voiceId": "en-GB-RyanNeural",
  "genreRule": "High-fantasy academy action manhwa webtoon art style, sharp black ink linework, crisp atmospheric illumination, vibrant high-contrast cel shading, textless 16:9 horizontal widescreen landscape aspect ratio (1920x1080 horizontal full bleed). Royal Astoria Academy: soaring carved limestone and slate-blue spires, brass-and-quartz arena barrier pylons, carved obsidian test monoliths, subterranean granite rift vaults with heavy iron gate collars, and crisp crimson-gold combo resonance trails.",
  "forbiddenRule": "STRICTLY FORBIDDEN STYLE DRIFT: Never generate modern streetwear, hoodies, sneakers, backpacks, asphalt streets, smartphones, cars, skyscrapers, or unrequested comic speech bubbles / non-HUD text captions. Never use nonchalant hands-in-pockets idle poses in combat. All characters strictly wear tailored high-fantasy academy combat uniforms, noble dueling coats, leather vambraces, or forged armor.",
  "crowdRule": "Softly blurred academy cadets, faculty, and noble spectators permitted ONLY in the Placement Courtyard and Dueling Amphitheater seating tiers. Inside Sub-Basement Trial Gates and Ashfall Rift Canyons, enforce strict solo-grinding isolation with zero extraneous spectators.",
  "defaultVaultDna": "high-fantasy academy action manhwa art style, sharp black ink linework, crisp cel shading, tailored academy fantasy combat attire, textless artwork",
  "exampleEntities": [
    "@{Ronan Hale}",
    "@{Gideon Sterling}",
    "@{Chief Examiner Bramwell Cole}",
    "@{Dean Isolde Mercer}",
    "@{Freya Ashworth}",
    "@{Lord Julian Mercer}",
    "@{E-Rank Alpha Dire Kobold}",
    "@{Quartermaster Garrett Vance}",
    "@{E-Rank Cave Crawler}",
    "@{E-Rank Broodmother Crawler}",
    "@{D-Rank Amber Swarm Drone}",
    "@{D-Rank Obsidian Hive Sentinel}",
    "@{Obsidian Gate Behemoth}",
    "@{Arcane Fang Twin Daggers}",
    "@{Obsidian Placement Golem}",
    "@{Aegis Tortoise Bulwark Ring}",
    "@{System HUD Panel}",
    "@{Ashworth Silver Rapier}",
    "@{Ashworth Rune-Buckler}",
    "@{C-Rank Basalt Stalker}",
    "@{C-Rank Ash-Fang Wyvern}"
  ],
  "vocabulary": {
    "diegeticScrolls": "wax-sealed academy dossiers/parchment evaluation ledgers",
    "diegeticSignage": "carved stone crest banners/brass pylon markers",
    "diegeticSteles": "Null-Basalt obsidian test golems/runic rift gate collars",
    "diegeticUi": "compact side-floating @{System HUD Panel} cards with exact <hud_text> readouts, concentric crimson-and-gold resonance rings/subtle spark trails"
  },
  "spatialEnclosures": {
    "astoria_placement_courtyard": "Expansive sunlit white-limestone academy courtyard flanked by slate-roofed Gothic arcades, twin runic obelisks, and rowed obsidian placement golems under a clear cobalt sky.",
    "astoria_dueling_amphitheater": "Sunken circular granite dueling arena ringed by glowing brass-and-quartz barrier pylons and tiered stone spectator galleries under open daylight.",
    "mirror_ward_arena": "Closed octagonal silver-slate and mirrored-quartz dueling chamber ringed by runescribed spatial evasion pylons and elevated Student Council observation balconies, lit by cool overhead mana chandeliers and pale dawn skylight slits.",
    "sub_basement_trial_gate_04": "Vaulted subterranean stone chamber lit by mounted iron mana sconces, centered around a massive anchored iron-and-runestone rift gate collar pulsing with violet mist.",
    "e_rank_crawler_caverns": "Deep subterranean limestone-and-obsidian rift cavern illuminated by glowing violet mana crystal veins, slick damp slate ledges, and jagged stalagmites.",
    "astoria_quartermaster_armory": "Vaulted stone-and-oak Academy quartermaster hall lit by warm forge hearths and high sunlit clerestory windows, lined with steel dagger racks, alchemy tonic shelves, and folded midnight-blue uniforms.",
    "d_rank_swarm_hive": "Vast subterranean amber-resin and obsidian honeycomb hive cavern illuminated by glowing molten-amber brood cells, hexagonal dark-basalt pillars, and hardened chitinous floor ridges.",
    "c_rank_magma_anomaly_chamber": "Cavernous subterranean obsidian-and-basalt volcanic rift chamber cracked by glowing crimson magma fissures and shattered runestone pillars.",
    "ashfall_frontier_gorge": "Jagged volcanic basalt canyon streaked with glowing crimson rift fissures and drifting ash under a tense overcast horizon.",
    "crimson_conduit_abyss": "Subterranean cracked dark-basalt bridge-plaza beneath the shattered arena conduit, ringed by jagged volcanic-obsidian spires, pulsing crimson-violet abyssal rift conduits, and glowing magma-crimson floor fractures.",
    "imperial_crown_finals_ring": "Elevated open-air polished white-marble-and-obsidian circular championship floor ringed by carved gold-and-quartz Imperial resonance obelisks, royal marble tribunal pavilion with crimson-and-gold canopies, and sunlit Astoria limestone spires under bright cobalt daylight."
  }
}
STUDIO_BIBLE_DIRECTIVES_END -->

---

## 📋 8. Act Novelty Ledger (`ACT_NOVELTY_LEDGER`)

```yaml
ACT_NOVELTY_LEDGER:
  current_act: 3
  burned_arenas:
    - "astoria_placement_courtyard (EP01 Placement Obelisk & Gideon Clash; EP02 post-armory emergency summons return hub only; EP04 public tribunal & challenge return)"
    - "sub_basement_trial_gate_04 (EP01 Alpha Dire Kobold Boss Chamber — 72-hour respawn cooldown; EP02 bounty & Gate 09 dispatch hub only; EP03 post-clear serial bronze lure inspection & Trial Gate 07 dispatch; EP04 Gate 07 dispatch & bounty payout)"
    - "e_rank_crawler_caverns (EP02 Deep E-Rank Crawler Pack & Broodmother Nest — cleared)"
    - "astoria_quartermaster_armory (EP02 uniform replacement & dagger runic honing — supply hub only)"
    - "d_rank_swarm_hive (EP03 D-Rank Gate 09 Amber Swarm Hive Chamber — cleared)"
    - "c_rank_magma_anomaly_chamber (EP04 Sabotaged C-Rank Gate 07 Magma Anomaly Chamber — cleared)"
    - "astoria_dueling_amphitheater (EP05 Freya Ashworth Buckler Parry Duel — cleared)"
    - "b_rank_crystal_rift_depths (EP08 Deep Frontier B-Rank Crystal Rift Depths — cleared)"
    - "imperial_frontier_registry (EP08 Imperial Frontier Registry Tribunal & Tier-C License Ceremony — hub)"
    - "tri_academy_frontier_colosseum (EP09 Tri-Academy Gauntlet Round One vs Ironspire Academy — cleared)"
    - "mirror_ward_arena (EP10 Quarterfinal vs Valenspire Academy & B-Rank Prism-Shard Golem Rift Trap — cleared; central conduit torn open)"
    - "crimson_conduit_abyss (EP11 Semifinal Live Rift Gauntlet vs B-Rank Molten-Carapace Juggernaut & A-Rank Saber-Fang Rift Stalker — cleared; opening elevator ascent only in EP12)"
  burned_antagonist_types:
    - "Arrogant Noble Vanguard Scion (Public Courtyard Duel — Gideon Sterling)"
    - "Hulking Melee Alpha Warchief (E-Rank Alpha Dire Kobold)"
    - "Violet-Crystal Cavern Pack Stalkers & Nest Boss (E-Rank Cave Crawler pack & E-Rank Broodmother Crawler)"
    - "Amber-Resin Swarm Pack Stalkers & Shield-Forelimb Hive Juggernaut (D-Rank Amber Swarm Drone pack & D-Rank Obsidian Hive Sentinel)"
    - "Volcanic Seismic Quadruped Anomaly Boss (Obsidian Gate Behemoth — Lv 24, 2.2s radial shockwave zoner)"
    - "High-AGI Lateral Evasion Rapier-and-Buckler Duelist (Freya Ashworth — Lv 18, Slip-Step Reflex)"
    - "Polearm-Wielding Hunter Guild Pursuit Vice-Commander & Obsidian Crystal Sentinel Boss (Vice-Commander Dorian Creed Lv 28 & B-Rank Void-Crystal Warden Lv 31)"
    - "Tower-Shield Vanguard Captain & Armored Rift Hound Pack (Commander Kaelen Vance Lv 30, Ironspire Vanguard Cadets & B-Rank Iron-Maw Rift Hounds)"
    - "Illusion-Ward Tactician, Mirror Puppet Decoys & Crystalline Rift Trap Golem (Tactician Cassian Vale Lv 31, Mirror Puppet Construct & B-Rank Prism-Shard Golem Lv 32)"
    - "Synchronized Multi-Boss Volcanic Tank & Apex Predator Stalker (B-Rank Molten-Carapace Juggernaut Lv 33 & A-Rank Saber-Fang Rift Stalker Lv 37)"
  burned_tropes:
    - "Placement_Obelisk_F_Rank_Underestimation"
    - "Hexagonal_Barrier_Shatter_By_5th_Hit_Crit"
    - "Single_Boss_Armor_Crack_Finisher"
    - "4_Core_Expulsion_Writ_Clear_And_Notched_Blade_Rehone"
    - "Target_Switch_Safe_Swarm_Stacking_And_Bronze_Lure_Sabotage_Trace"
    - "Sabotaged_C_Rank_Gate_Shockwave_Bridging_And_Tier2_1500_Crit_Unlock"
    - "Slip_Step_Lane_Caging_And_C_Rank_Buckler_Shatter"
    - "Siege_Halberd_Cordon_Break_And_Void_Crystal_Warden_Core_Shatter"
    - "Party_Safe_Resonance_Tower_Shield_Shatter_Round_One"
    - "Mirror_Construct_Contact_Telemetry_And_Prism_Golem_Shatter"
    - "Multi_Boss_Split_Tank_And_Tier_4_Every_3rd_Hit_Awakening"
  active_debts:
    - "Lv 34 | EXP 3,500/19,000 | HP 490/490 | MP 392/392 | STR 39 | AGI 53 | INT 49 | 7,425 sp | 0 mana draughts | Imperial Tier-C Solo Rift License (250 gp) | Tier 4 Relentless Resonance (Every 3rd hit, 2,500% / 25x Crit, 6.0s decay)"
    - "00:10:00 Imperial Snap-Finals Elevation Decree triggered by Lord Julian Mercer forcing Ronan straight from Crimson Conduit Abyss into the Imperial Crown Finals Ring against Lv 38 A-Rank Deflection-Plate Champion Valerius Thorne (EP12)"
    - "Ronan left uniform sleeve still shredded (torn_left_sleeve) and 0 mana draughts remaining carrying directly from EP11 into EP12 Finals ascent"
    - "Iron-Vanguard Guild ambush docket (Viktor Kade & Dorian Creed) & Lord Julian Mercer's exposed Imperial-black siphon rune pending post-Finals tribunal"
```

---

## 🛡️ EP10+ Visual QA Prevention Rules (Series 10 Isolated)
- **Arcane Fang Dagger 1:1 Silhouette Lock:** Always keep `arcane_fang_dagger.scene_anchor` locked verbatim to `09_Item_Arcane_Fang_Twin_Daggers.jpg` (`25cm dark-obsidian single-pointed dagger, glowing crimson edges, gold rune fuller, curved dark-iron crossguard, black grip` — NEVER write `"double-edged"`, which triggers double-tipped Darth-Maul blade hallucinations), and lock Ronan's left hand explicitly empty (`zero second dagger, zero weapon in left hand, single-pointed short dagger only, zero longsword`).
- **Freya Single-Rapier Buckler Isolation:** In Freya combat frames, explicitly lock `ONE single @{Ashworth Silver Rapier} strictly in right hand only; left forearm holds ONLY circular @{Ashworth Rune-Buckler} with zero blade attached to buckler and zero second rapier`.
- **3+ Cast Textless Label Shield:** On non-HUD multi-character ensemble scenes (`CAST.length >= 3`), NEVER include numeric `<N>-year-old <Title>` bio prefixes inside `vault/entities.json` `dna` strings (keep ages strictly in JSON `"age"` metadata) and append `pure textless scene, zero nameplates, zero white caption boxes, zero character bios` so Google Flow never renders character-profile caption cards.
- **Zero "Middle Finger" Ring Phrasing:** Never write `"middle finger"` in ring DNA or `<action_layer>` on raised-hand poses (`aegis_tortoise_bulwark_ring`); always write `"left ring finger"` or `"closed left hand (zero raised single finger)"`.
- **Eye-Level Stage 1 Arena Reference Plates (Zero Bird's-Eye Wallpaper):** Always generate Stage 1 Location reference plates for arenas/colosseums/courtyards at **human eye-level standing directly on the walkable floor** (`zero aerial view, zero bird's-eye view, zero top-down view`). High aerial drone reference plates force Google Flow to paste characters like giants on top of a miniature stadium.
- **Unarmed Bystander Weapon-Bleed Lock:** Whenever a bladed weapon (`@{Ashworth Silver Rapier}` or `@{Arcane Fang Dagger}`) appears in `<item_refs>` alongside unarmed/shield-only cast (`@{Gideon Sterling}`, `@{Commander Kaelen Vance}`), explicitly lock the non-owner's hands (`both hands completely empty and unarmed, zero sword, zero rapier` or `shield-only, completely swordless, zero rapier held by Kaelen`) so Flow never clones the blade into their hands.
- **Zero Colon-Split Spatial Prose (`Far left: / Center: / Far right:`):** Never structure 3-character `<action_layer>` prose as three colon-headed sentences (`Far left: ... Center: ... Far right: ...`), which triggers 3-panel vertical black divider bars; always write one continuous unified single-panel scene (`zero vertical divider lines, zero panel borders, zero split-screen frames`).
- **2-Cast Textless Shield & Separated Casting/Dagger Arms:** Extend `pure textless cinematic action frame, zero white text boxes, zero caption cards` to `2`-cast combat scenes featuring titled characters, and whenever Ronan fires an open-palm spell while holding `@{Arcane Fang Dagger}`, keep his dagger hand physically separated low by his right thigh away from the shield/casting palm so Flow never merges or clones the blade.
- **Zero "Halo" Noun on Resonance Aura (`EP11+` Anti-Saint-Halo Lock):** Never write `"mana halo"` or `"resonance halo"` in `<action_layer>` (diffusion renders a literal golden angel halo above the character's head); write `"swirling crimson-gold aura sparks orbiting dagger blade and forearms, zero halo above head"`.
- **Right-Hand Thrust Geometry (`EP11+` Anti-Left-Hand Swap):** When Ronan thrusts `@{Arcane Fang Dagger}` forward with his right hand in combat, frame him either on the **right facing left** OR in **three-quarter rear-left view** so his right arm naturally leads toward the target (avoid chest-facing left-to-right lunges that force diffusion to swap the dagger into his left hand).
- **Lord Julian Mercer Coat Isolation (`EP12+` Anti-Gideon Wardrobe Bleed):** On any scene featuring `@{Lord Julian Mercer}`, explicitly lock `wearing tailored solid dark-charcoal-and-gold formal coat (zero white coat, zero white-and-crimson coat)` so Google Flow never bleeds Gideon Sterling's white-and-crimson noble coat onto Julian or Bramwell Cole.
- **Single-Ended Polearm & Held-Prop Contact Lock (`EP12+`):** On polearms (`@{Aegis Deflection War-Glaive}`, halberds), always lock `single blade on top end only and plain blunt lower shaft (zero double-ended polearm)`; on handheld medallions/daggers, lock `firmly gripped inside closed fingers (zero floating prop, zero duplicate plaques)` and on HUD panels explicitly suppress `"System HUD Panel"` meta-headers (`zero title header, zero meta-label words`).
