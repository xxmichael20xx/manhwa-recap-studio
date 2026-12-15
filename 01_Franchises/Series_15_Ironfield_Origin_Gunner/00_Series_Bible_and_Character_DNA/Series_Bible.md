# 📘 Series 15 Master Bible — IRONFIELD: Origin Gunner (v2.1 Reboot)

> **Franchise ID:** `Series_15_Ironfield_Origin_Gunner` (`FRAN-IOG-015`)  
> **Format:** `16:9` Single-Panel Full-Bleed Landscape (`1920x1080`)  
> **Pacing Profile:** `storyteller_velocity` v2.1 (`11–16w/scene`, `~5–7s` avg cut at `128 WPM`, max `18w` / `8.5s`, `~240–288` scenes/ep, `--scene-pause 350`)  
> **Release Cadence:** Discrete Per-Act Features (`>= 120` mins / `2h+` per Act, `5–6` episodes/Act; `(Part 1)`, `(Part 2)`, `(Part 3)`, `(Complete)`)  
> **Audio Engine:** Narrator `en-US-AndrewNeural` (`rate: "-4%"`) + Chibi System Fairy Pip `en-GB-MaisieNeural` (`pitch: "+0Hz"`, `rate: "+2%"`)  
> **Visual Engine:** Bright Sunlit Digital VRMMO Aesthetic + Hybrid Skia Canvas VR Combat HUD (`<vr_overlay>` live Monster `LV + HP` bars & every-hit floating damage numbers) + Play-Once Smooth `Static <-> Animated` Transitions (`<= 6` Veo clips/ep — 1 Wave of 6 pilot cap via `franchise.json max_i2v_per_episode`, reversible to `24`, held strictly until `100%` static plates pass `/manhwa-vision-audit`)

<!-- STUDIO_BIBLE_DIRECTIVES_START
{
  "styleName": "Vibrant Sunlit Digital VRMMO & Modern 2033-2036 Manhwa",
  "format": "16:9",
  "voiceId": "en-US-AndrewNeural",
  "voiceRate": "-4%",
  "systemVoiceId": "en-GB-MaisieNeural",
  "systemVoicePitch": "+0Hz",
  "systemVoiceRate": "+2%",
  "pacingProfile": "storyteller_velocity",
  "genreRule": "Vibrant sunlit digital high-fantasy VRMMORPG (bright azure sky, white-stone hubs, emerald starter meadows, crisp translucent cyan holographic UI) paired with grounded modern 2033-2036 real-world scenes.",
  "forbiddenRule": "Zero dark gothic gloom in VR daylight hubs/fields, zero physical lore books in VR intro, zero low-IQ tutorial mockery, zero banned AI names, zero multi-panel split strips in 16:9.",
  "crowdRule": "Public hubs (Suncrest Arrival Plaza) and starter fields (Suncrest Gate Meadow) are lively, sunlit, and actively populated with natural-scale players and merchants (populated_crowd: true).",
  "defaultVaultDna": "Vibrant sunlit high-fantasy digital VRMMO manhwa cel-shading, sharp ink linework, full adult proportions.",
  "vocabulary": ["IRONFIELD", "Suncrest", "Awakening Stone", "Origin Gunner", "Mana Scattergun", "Teleport Scroll", "Ironcrown Syndicate"],
  "spatialEnclosures": ["grant_bedroom_irl", "hollis_family_apartment", "st_jude_general_icu", "vr_arena_flashback_2041", "rainy_alley_flashback_2041", "suncrest_arrival_plaza", "suncrest_gate_meadow", "suncrest_emerald_wilds", "suncrest_forge_hall", "amberbrook_limestone_quarry", "amberbrook_crystal_cavern"],
  "canon_bans": [
    { "episodes": "EP01", "pattern": "\\b(?:hidden\\s+nodes?|launch\\s+(?:timer|clock|window)|\\d{2}:\\d{2}\\s+(?:remaining|left))\\b", "message": "Awakening Stone requires 100% unskipped Sky Intro + Manuals + all 7 World Lore Volumes — zero timed node puzzles or launch countdowns." },
    { "episodes": "EP01-EP03", "pattern": "\\b(?:crimson\\s+sky|hijack(?:ed|s|ing)?\\s+(?:the\\s+)?(?:sky|server|plaza|broadcast)|seals?\\s+the\\s+safe\\s+zone|controls?\\s+(?:suncrest|the\\s+plaza))\\b", "exclude_zones": ["vr_arena_flashback_2041"], "message": "Act 1 Launch Week: IRONFIELD is newly launched — zero guilds control safe zones or hijack global sky feeds." },
    { "episodes": "EP01-EP02", "pattern": "\\b(?:[1-9]\\d{3,}|\\d{1,3},\\d{3})\\s+gold\\b", "message": "Act 1 Launch Week economy ($1 = 0.5 Gold, 100% player-farmed): zero 1,000+ Gold bounties on Day 1–2 (use real-world USD cash escrow instead)." }
  ]
}
STUDIO_BIBLE_DIRECTIVES_END -->

---

## 1. Executive Premise & Regression Hook (Checklist #1 — Zero Banned Names)

- **Protagonist:** **Grant Hollis** (`IGN: BLANK`, altered VR avatar face, same male gender).
- **The Past-Life Tragedy (2041 Flashback):** Five years after the world's first true biometric neural VRMMORPG **IRONFIELD** launched in **May 2036**, Grant reached high rank by brute grit—but his naive public defiance against the ruthless corporate guild oligarchs of the **Ironcrown Syndicate** (chaired by billionaire **Raymond Hargrave**) triggered total retaliation. Syndicate hit squads PK-camped Grant's character out of the game, froze his family's accounts, and orchestrated a real-world ambush that killed his father **Frank Hollis** and older sister **Hannah Hollis**, leaving his mother **Ruth Hollis** dying alone in St. Jude General ICU before Grant himself was killed.
- **The Regression (May 2033 — 3 Years Before Launch):** Grant jolts awake in his own sunlit bedroom (`Grant Bedroom (IRL)`) on **May 14, 2033**—three full years before IRONFIELD's global servers ever switch on. Frank and Hannah are alive at the breakfast table; Ruth's early degenerative illness hasn't reached critical stage yet.
- **Grounded Opening Arc (Cope -> Assess -> Plan Ahead):** Grant does NOT dive into VR in minute 1. He spends real emotional weight coping with the shock, verifying the date, embracing his living family, taking stock of every dollar and timeline advantage, securing a biometric dive pod early, and building a disciplined 3-year blueprint to:
  1. Hide his real identity completely using IRONFIELD's Character Creation facial customization (`Grant Hollis (VR)`, IGN: `BLANK`).
  2. Claim the server's **One-and-Only Awakening Stone** on Launch Day by being the World-First player to **watch 100% of the sky-hologram game intro + read 100% of every digital manual and all 7 World Lore volumes unskipped** (zero paper books, zero timed node puzzles; colossal holographic sky-display + floating HUD).
  3. Fund Ruth's early preventative treatment (conversion: **`$1 USD = 0.5 Gold`** / **`1 Gold = $2 USD`**), protect Frank & Hannah, dismantle the Ironcrown Syndicate from the shadows, and claim **Global Top Rank 1**.

---

## 2. Core Class, 4 Locked Origin Skills & Mana Shotgun Mechanics (Checklist #2 & #4)

### 2.1 Origin Class: `Origin Gunner` (1-of-1 Server Unique)
- **Trigger:** On Launch Day in sunlit `Suncrest Arrival Plaza`, millions glance at the **colossal sky-hologram intro projection** overhead and sprint straight for early spawns. Grant watches **100% of the sky-hologram game intro unskipped**, then reads **100% of every beginner/combat/economy digital manual and all 7 World Lore volumes (including footnotes) unskipped** — unlocking the hidden World-First 100% Archive Completion reward (zero timed puzzles, zero mockery from passing players—smart gamers respect thorough prep; bystanders simply glance curiously before rushing toward the field gates).
- **The Awakening Spectacle:** A **colossal pillar of blinding golden light** shoots down from the open sky directly onto Grant while a **server-wide Golden Global Announcement Banner** blazes across the heavens for every player on Earth, bestowing the **`One-and-Only Awakening Stone`**.
- **Signature Weapon — `Break-Action Mana Scattergun`:** Compact break-action side-by-side dual-barrel short mana shotgun with glowing cyan mana-crystal breech capacitor (fires pure condensed mana slugs/pellets; zero physical ammo shells).
  - **Mana Cost:** **`1 MP`** per basic trigger pull (zero MP = dry-fire click until MP regenerates or potion is used).
  - **Reload Balance:** Firing both barrels or cycling a blast requires a crisp **`1.8s` mana-capacitor breech reload** (reduced `-0.05s` per 10 AGI / Rank upgrades, hard floor `0.6s`).
- **Core Origin Passive — `Vital Harvest` (PvE-Only Anti-Exploit Locked):**
  - Every solo/primary-contribution (`>= 85%` damage) PvE monster kill permanently adds `+1 Max HP` (`+5` Elite, `+25` Field Boss, `+50` Raid Boss) — strictly PvE only, zero stats from summons/dummies/PvP alts, disabled against mobs `> 10` levels below **Highest Achieved Level**.
  - **Resonant Chamber:** Grant's shotgun converts `10%` of his bonus Max HP directly into bonus **True Mana Damage** added to his Weapon ATK!

### 2.2 Strictly Locked 4-Skill Kit (Zero Swappable Slots — Upgradeable Rank I -> Rank X)
Unlike normal classes that swap skills freely from trainers, **Origin Gunner** permanently locks all 4 active skill slots to **4 signature upgradeable skills** (ranked up via Mastery XP + Skill Tomes + Gold):

| Slot | Skill Name | MP Cost | Cooldown | Reload | Core Mechanic & Upgrade Curve (`Rank I -> X`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Basic Shot** | `1 MP` | `0s` | `1.8s` | Concentrated dual-bore cyan mana blast (`100% -> 190%` Weapon + Resonant DMG). Bread-and-butter precision shot. |
| **2** | **Spread Shot** | `4 MP` (`1+3`) | `6s` | `1.8s` | Wide 5-pellet radiant fan cone (`65% -> 125%` per pellet) clearing clustered mobs (`Dew Slimes`, `Cap Mushrooms`) in one burst. |
| **3** | **Ricochet Shot** | `6 MP` (`1+5`) | `10s` | `1.8s` | High-velocity banking mana slug that rebounds between `2 -> 5` targets, gaining `+15%` bonus damage per bounce! |
| **4** | **Anchoring Shot** | `7 MP` (`1+6`) | `14s` | `1.8s` | Heavy kinetic cyan tether-slug (`140% -> 240%` DMG) that pins/roots the struck target for `2.5s -> 4.5s`, halting boss charges & retreats. |

---

## 3. Leveling Curve, Live VR Combat Visuals & Arithmetic Ledger (Checklist #3 & #4)

- **Level Cap & Monster Ceiling:** Player Cap `Lv.150` (5 Job Tiers); Over-Cap Apex Boss Ceiling `Lv.180`. Over-level kills are 100% possible via mechanics, weak points, and Anchoring Shot kiting (zero artificial level-gap miss walls).
- **Lv.1 Baseline (`Grant Hollis (VR)`):** `HP 120/120`, `MP 40/40`, `STR 8`, `AGI 12`, `VIT 10`, `PER 14`, `INT 10`. Starter `Break-Action Mana Scattergun (Common +0)`: `22 Base Mana ATK`.
- **Auditable Act 1 Combat Benchmarks (`Lv.1–5` Suncrest Gate Meadow):**
  - **Lv.1 `Dew Slime` (`45 HP`):** `Basic Shot` = `-28` (`17/45 HP`), second `Basic Shot` = `-28` (`DEFEATED`, `0/45 HP`, `1 MP` x2, `1.8s` reload between shots!). Crit weak-point core hit = `CRITICAL HIT! -46` (1-shot!).
  - **Lv.2 `Cap Mushroom` (`72 HP`):** `Spread Shot` across 3 mobs = `-32` / `-32` / `-34` simultaneous pop-ups!
  - **Lv.3 `Pebble Turtle` (`110 HP`, high physical shell DEF):** Regular swords bounce for `-6`, while Grant's Resonant Mana `Anchoring Shot` pins its shell for `-58` followed by `Ricochet Shot`!
  - **Lv.10 Field Mini-Boss `Crowned Dew King` (`1,850 HP`):** Requires `Anchoring Shot` root + reload rhythm + mana potions — genuine tactical fight!
- **Mandatory Hybrid VR Combat Visual Contract (Point #12):**
  - EVERY monster inspect or combat frame MUST include a `<vr_overlay>` JSON block in `02_Prompt_Matrix.md` rendered by Studio's Skia `VrOverlayRenderer` (`LV.X` + Monster Name + live draining `HP` bar + pop-up damage numbers `-28` / `CRITICAL HIT! -64` + `SKILL | -MP | RELOAD` pill), paired with glowing cyan mana muzzle/impact VFX in the underlying Google Flow plate!

---

## 4. Gear Upgrade Loop, Economy (`$1 = 0.5 Gold`), Teleport Scrolls & VR Rules (Checklist #5, #6, #7, #9, #10)

1. **4-Pillar Gear Loop:** Crafting (`Construction & Combining`), Enchanting (`+1..+6` `100%` safe, `+7` `50%`, `+8` `20%`, `+9` `10%`, `+10` `5%` + Safeguard/Perfect Scrolls), Slot-Dependent Imbuing (Weapons: `%` Mana DMG / Crit / Reload Speed; Armor: DEF / Evasion / CC Resist; Jewelry: Max MP / MP Regen / CDR), and `1–3` Rune/Gem Sockets.
2. **Gold Economy Lock (Point #13):** **`$1 USD = 0.5 Gold`** (**`1 Gold = $2 USD`**). Zero credit-card minting—100% of Gold enters circulation via monster drops, quests, and boss clears.
   - Global Auction House (`5%` tax) vs. Personal Player Stalls (`0%` tax in `Suncrest Arrival Plaza`), Linked Town Warehouses (`100%` death-safe), and Loot Ownership (`>= 85%` damage = `100%` exclusive drops).
3. **Region-Locked `Region Teleport Scroll` (Point #16):** Consumable scroll sold at town merchants (`2 Gold` each) or dropped by field chests. Instantly warps the player back ONLY to **maps/regions they have already physically visited and registered** (cannot warp to undiscovered regions; blocked while combat-tagged).
4. **Character Creation & Biometric Privacy (Point #15 & Checklist #7, #10):**
   - 1 biometric neural-bound account per citizen (zero P2W pod buffs, zero bot farms).
   - **Appearance Toggle:** Players choose on first login to keep their real-life face OR customize facial structure, hair, and build (**gender locked to biometric gender**). Grant customizes his VR face completely (`IGN: BLANK`, silver-streaked slate hair, sharp amber eyes) + enables Anonymous World-First broadcast toggle + Zero-Knowledge Clearing KYC escrow so Raymond Hargrave's Ironcrown Syndicate cannot trace `BLANK` to Grant Hollis!
   - **VR Time & Logout:** `2:1` in-game-to-real-world time ratio, `2` real-world hour continuous dive limit with `5`-min warning (postponed cleanly until out of combat; introduced organically in Act 1 only when relevant—zero abrupt opening info-dump).
5. **High-HP Recovery & Tactical CC:** `%`-based out-of-combat regen (`2%/s`), Inn rest, `% Max-HP` Elixirs, Mana Flasks (`+25 MP`), plus Stun, Root, Silence, and `%`-HP Poison.

---

## 5. Bright Sunlit World Map & Monster Atlas (Checklist #8 — Gate-of-Alker-Inspired Original IP)

1. **Hub Town 1 — `Suncrest Arrival Plaza` (`populated_crowd: true`):** Gleaming sunlit white-stone starting city with marble plazas, translucent cyan holographic spawn arches, colossal **Sky-Hologram Lore Projection** overhead, lively player stalls, Request Board, Warehouse, Blacksmith, Potion/Scroll Vendor, and Job Hall.
2. **Zone 1 (Lv.1–5) — `Suncrest Gate Meadow` (`populated_crowd: true`):** Gate-of-Alker-inspired original IP starter field directly outside Suncrest's white fortress gate: bright sunlit paved concrete-stone arrival apron -> pale arched stone footbridge over a crystal turquoise brook -> lush sunlit emerald starter meadow dotted with wildflowers.
   - **Locked Mob Roster:** `Dew Slime` (Lv.1), `Cap Mushroom` (Lv.2), `Pebble Turtle` (Lv.3), Field Mini-Boss `Crowned Dew King` (Lv.10).
3. **Zone 2 (Lv.6–18) — `Amberbrook Limestone Quarry`:** Sunlit terraced golden-limestone quarry cliffs & crystal caves (`Rock Crab`, `Amber Golem`, Hidden Boss `Sunforge Colossus` Lv.22).
4. **Hub Town 2 (Lv.20+) — `Skyport Veridian`:** Elevated trade citadel controlling Act 2–3 guild markets and Ironcrown Syndicate turf.

---

## 6. Unified Core Character, Creature, Prop & Zone Roster

### Carried Over from v1 (10 Verified Stage 1 Plates Already On Disk)
1. `@{Grant Hollis (IRL)}` — 19–22yo protagonist in real world (`character_vault/01_Protagonist_Grant_Hollis_IRL.jpg`)
2. `@{Ruth Hollis (IRL)}` — Mother, 49 (`character_vault/04_Family_Ruth_Hollis_IRL.jpg`)
3. `@{Hannah Hollis (IRL)}` — Older sister, 25 (`character_vault/05_Family_Hannah_Hollis_IRL.jpg`)
4. `@{Frank Hollis (IRL)}` — Father, 52 (`character_vault/06_Family_Frank_Hollis_IRL.jpg`)
5. `@{Mikaela Reyes (IRL)}` — Childhood friend, 22 (`character_vault/18_Ally_Mikaela_Reyes_IRL.jpg`)
6. `@{System Fairy Pip}` — Chibi AI game system fairy mascot (`en-GB-MaisieNeural`, `+0Hz` pitch, `+2%` rate) (`character_vault/09_Mascot_System_Fairy_Pip.jpg`)
7. `@{One-and-Only Awakening Stone}` — Golden-seamed octahedral origin relic (`character_vault/14_Item_One_and_Only_Awakening_Stone.jpg`)
8. `@{System HUD Panel}` — Translucent holographic UI panel (`character_vault/15_Item_System_HUD_Panel.jpg`)
9. `@{Ironfield Neural Dive Pod}` — Biometric full-dive capsule (`character_vault/16_Item_Ironfield_Neural_Dive_Pod.jpg`)
10. `@{St. Jude General ICU}` — Past-life flashback & Ruth's clinic checkup room (`vault/st_jude_general_icu.jpg`)

### New Stage 1 Plates Required for Act 1 (`10` Total — Operator-Requested Bright Sunlit Upgrade)
1. `@{Grant Hollis (VR)}` — Altered VR avatar face (`IGN: BLANK`), silver-streaked charcoal hair, sharp pale-amber eyes, sleek cobalt-and-white sunlit VR scout coat
2. `@{Break-Action Mana Scattergun}` — Compact break-action side-by-side dual-barrel short mana shotgun with glowing cyan breech capacitor
3. `@{Region Teleport Scroll}` — Rolled ivory parchment scroll with glowing cyan compass-rune wax seal
4. `@{Dew Slime}` (`kind: "creature"`) — Lv.1 bright translucent sky-blue gelatinous starter slime
5. `@{Cap Mushroom}` (`kind: "creature"`) — Lv.2 stout bouncy crimson-and-cream spotted walking mushroom creature
6. `@{Pebble Turtle}` (`kind: "creature"`) — Lv.3 compact round moss-and-granite shelled starter turtle creature
7. `@{Grant Bedroom (IRL)}` — Morning sunlit 2033 bedroom with rumpled bed, desk, wall calendar, and planning notebook
8. `@{Hollis Family Apartment}` — Bright warm sunlit 2033-2036 family apartment living room with oak floor, breakfast table, sheer morning curtains, and VR dive pod (replaces v1 gothic night apartment)
9. `@{Suncrest Arrival Plaza}` — Bright sunlit white-stone VR hub plaza with cyan holographic arches & sky-hologram space (`populated_crowd: true`, eye-level, zero oversized foreground props)
10. `@{Suncrest Gate Meadow}` — Bright sunlit concrete-stone outer gate apron -> arched pale stone bridge over turquoise stream -> lush emerald starter meadow (`populated_crowd: true`, eye-level, zero oversized foreground props)

### Act 1 Expansion Stage 1 Plates (`EP02–EP05` — 9 Locked Plates on Disk)
1. `@{Bramwell Cole}` (`kind: "character"`) — Ironcrown Syndicate Field Scout Captain (`character_vault/19_Antagonist_Bramwell_Cole.jpg`)
2. `@{Amber Golem}` (`kind: "creature"`) — Lv.12 golden-limestone & amber-crystal quarry construct (`character_vault/20_Creature_Amber_Golem.jpg`)
3. `@{Crowned Dew King}` (`kind: "creature"`) — Lv.10 sapphire-cyan sovereign slime Field Mini-Boss (`character_vault/21_Boss_Crowned_Dew_King.jpg`)
4. `@{Sunforge Colossus}` (`kind: "creature"`) — Lv.22 sixteen-foot golden-limestone & solar-furnace Hidden Boss (`character_vault/22_Boss_Sunforge_Colossus.jpg`)
5. `@{Blue Mana Flask}` (`kind: "item"`) — Faceted crystal glass `+25 MP` recovery potion flask (`character_vault/23_Item_Blue_Mana_Flask.jpg`)
6. `@{Golden Enchant Scroll}` (`kind: "item"`) — Rolled warm-gold `+1..+6` enchanting parchment scroll (`character_vault/24_Item_Golden_Enchant_Scroll.jpg`)
7. `@{Suncrest Forge Hall}` (`kind: "location"`) — Bright sunlit white-stone & bronze VR blacksmith hall (`vault/suncrest_forge_hall.jpg`)
8. `@{Amberbrook Limestone Quarry}` (`kind: "location"`) — Sunlit terraced golden-limestone canyon quarry (`vault/amberbrook_limestone_quarry.jpg`)
9. `@{Amberbrook Crystal Cavern}` (`kind: "location"`) — Subterranean vaulted limestone & cyan-amber crystal boss sanctuary (`vault/amberbrook_crystal_cavern.jpg`)

---

## 7. Multi-Episode Arc Roadmap (4 Discrete Acts x 5 Episodes = 20 Episodes, `>= 120m` Per Act)

- **Act 1 (`EP01–EP05`, `~130 mins`, Part 1):** *The Second Chance & The Origin Gunner*
  - **EP01 (`~26 mins`, `240–264` scenes):** Regression wake-up in `May 2033` -> Past-life Ironcrown Syndicate tragedy flashback -> Emotional coping, family reunion, & 3-year blueprint -> `May 2036` Launch Day dive -> Altered VR face creation (`BLANK`) -> Sunlit `Suncrest Arrival Plaza` Sky-Hologram Lore & Digital Trial -> Blinding Golden Sky-Beam & Global Announcement claiming `One-and-Only Awakening Stone` -> Origin Gunner 4-skill lock & `Break-Action Mana Scattergun` -> Crossing the bridge into `Suncrest Gate Meadow` for first live-HUD `Dew Slime` / `Cap Mushroom` / `Pebble Turtle` kills (`1 MP`, `1.8s` reload, floating HP bars & damage pop-ups!).
  - **EP02 (`~26 mins`):** Mastering `Spread Shot` & `Ricochet Shot` across `Suncrest Gate Meadow`, first `Region Teleport Scroll` profit loop (`$1 = 0.5 Gold`), funding Ruth's early preventative clinic regimen cleanly via zero-knowledge escrow.
  - **EP03 (`~26 mins`):** Crossing into `Amberbrook Limestone Quarry`, first encounter with Ironcrown Syndicate scouts monopolizing spawns, tactical `Anchoring Shot` solo kiting.
  - **EP04 (`~26 mins`):** Triggering the `Crowned Dew King` / hidden quarry chain, upgrading `Break-Action Mana Scattergun` to `+6`, outsmarting Ironcrown ambushers without revealing Grant's real identity.
  - **EP05 (`~26 mins`):** Act 1 Climax — Solo clearing the Lv.22 `Sunforge Colossus` world-first under anonymous broadcast, securing Ruth's full cure fund, and putting `BLANK` on Global #1 Kenji Morita's radar.
- **Act 2 (`EP06–EP10`, `~130 mins`, Part 2):** *Skyport Veridian & The Syndicate Market War* — Breaking Ironcrown's Auction House monopoly, upgrading all 4 Origin skills to Rank IV, protecting Frank & Hannah in real life.
- **Act 3 (`EP11–EP15`, `~130 mins`, Part 3):** *The Tier-3 Raid Trials & Global Top 10 Clash* — High-tier dungeon raids, Raymond Hargrave's direct bounty on `BLANK`, public duel against Syndicate champions.
- **Act 4 (`EP16–EP20`, `~130 mins`, Complete):** *Crown of Suncrest & Global Top Rank 1* — Dismantling Ironcrown Syndicate in both worlds, final apex clash for **Global Top Rank 1**, and the Hollis family's bright new future.

---

## 8. Series 15 v2.1 Vision & Production Locks (EP01+ Permanent)
1. **Strict `11–16w/scene` Fast-Cut Velocity (`5–7s` avg, `max 18w` / `8.5s`):** 1 punchy visual beat per cut — zero 15-second static holds.
2. **100% Digital VR Presentation:** Zero physical lore books; all VR tutorials, system messages, and announcements appear as radiant holographic sky projections or floating HUD windows.
3. **Hybrid Live VR Combat Visuals:** Every monster inspect/combat scene MUST define `<vr_overlay>` (`LV + HP` bar + pop-up damage numbers + skill/MP/reload pill) synced 1:1 with the combat arithmetic ledger, paired with glowing cyan mana muzzle/impact VFX in Flow plates.
4. **Element-Free `populated_crowd: true` Establishing Shots:** Wide bustling hub/field establishing shots omit Location Elements automatically so crowds render at natural adult height (`zero miniature crowds`).
5. **Eye-Level Walkable Location Plates (Zero Oversized Foreground Props):** All new Stage 1 location plates (`Grant Bedroom`, `Suncrest Arrival Plaza`, `Suncrest Gate Meadow`) forbid foreground signposts, bulletin boards, barrels, or crates.
6. **Stationary Room-Occupant Invariant:** Resting/sleeping/seated room occupants stay declared in `CAST` across every visible camera angle in that room.
7. **Post-Vision-Audit Smooth I2V Gate:** Generate `100%` of static `.jpg` plates and pass `/manhwa-vision-audit` BEFORE spending a single Flow credit on `<= 24` Veo `.mp4` action clips (rendered 1x no-loop with `0.22s` smooth static<->animated bridges).
8. **Flow-Baked VR Combat HUD Parity Lock (`EP02+` Onward):** (a) Every `vr_overlay` in multi-species combat MUST list ALL visible monster species in `targets` with canonical `lv`/`max_hp` so Google Flow never invents placeholder levels/HP; (b) Non-hit combat beats (`hits: []`) MUST emit `"zero floating damage numbers"` in both `Floating VR UI` and Layer 5; (c) Combat scenes without player damage MUST emit `"zero overhead player nameplate on the left side"`, and player damage beats MUST use `"BLANK"` (never real name `"Grant Hollis"`).

---

## 9. ACT_NOVELTY_LEDGER (Act 1 `EP01–EP05` Complete — Act 2 Ready)

```json
{
  "act_1_complete": {
    "episodes": ["EP01", "EP02", "EP03", "EP04", "EP05"],
    "new_stage1_plates_ep02_ep05": [
      "Bramwell Cole (character)",
      "Amber Golem (creature)",
      "Crowned Dew King (boss)",
      "Sunforge Colossus (boss)",
      "Blue Mana Flask (item)",
      "Golden Enchant Scroll (item)",
      "Suncrest Forge Hall (location)",
      "Amberbrook Limestone Quarry (location)",
      "Amberbrook Crystal Cavern (location)"
    ],
    "burned_arenas": [
      "suncrest_emerald_wilds",
      "amberbrook_limestone_quarry",
      "amberbrook_crystal_cavern"
    ],
    "burned_antagonist_types": [
      "Ironcrown Syndicate Field Scout Captain (Bramwell Cole — Iron Vanguard gauntlet brawler, EP02-EP04)"
    ],
    "burned_plot_beats": [
      "Launch-Week USD cash escrow bounty hunt ($100k -> $250k)",
      "Safe +1..+6 forge enchanting + Amber Core imbuing (1.45s reload)",
      "85%+ exclusive raid loot steal on Lv.10 Field Mini-Boss Crowned Dew King",
      "10-level over-level hidden boss solo clear (Lv.22 Sunforge Colossus, 5,400 HP) + Suncrest Resonance Gem socket",
      "Ruth Hollis preventative surgery & full cure fund secured ($24,100 USD via Zero-Knowledge Clearing)"
    ],
    "active_debts_for_act2": [
      "Global Rank #1 Kenji Morita golden whisper inviting BLANK to Skyport Veridian before Ironcrown locks the trade gates",
      "Raymond Hargrave & Ironcrown Syndicate pivoting elite squads to Skyport Veridian (Lv.20+) Auction House monopoly",
      "Protecting Frank & Hannah Hollis's physical safety & commute privacy as Ironcrown escalates corporate pressure",
      "Upgrading Anchoring Shot to Rank III and pushing all 4 Origin skills toward Rank IV in Act 2"
    ]
  }
}
```
