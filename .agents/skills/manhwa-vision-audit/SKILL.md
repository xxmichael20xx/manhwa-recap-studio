---
name: manhwa-vision-audit
description: Read-only 3x4 (12 scenes @ 640x360) AI Vision contact-sheet auditor with anatomy/weapon-silhouette/prop-cardinality sweep, local Pillow red-circle annotation, plain-list defect reporting, in-studio 02_Prompt_Matrix.md sync, and targeted Vision Fix Wave-of-6 Markdown export. Trigger with /vision-audit.
---

# 👁️ Manhwa Post-Render AI Vision Audit (`/vision-audit`)

## 1. Mandatory Pre-Flight Alignment (`ask_question`)
Before running any audit or touching any files:
1. If the target **Series**, **Episode**, **rendered image folder** (default `EPXX/images/` or operator-supplied `Downloads/...` path), or **action mode** is unspecified, inspect active franchises/episodes on disk and **HALT** to invoke `ask_question`:
   - **Question 1 — Target Series & Episode:** List the most recent active franchises/episodes on disk (recommended latest first).
   - **Question 2 — Audit Mode:**
     1. `(Recommended) Audit + Fix Flagged Scenes (sync in-studio 02_Prompt_Matrix.md + export Markdown Vision Fix Wave-of-6 deck with exact TARGET COLLECTION placement)`
     2. `Read-Only Audit Only (zero edits to current episode; log prevention rules strictly to that series's Series_Bible.md for EP_N+1 onward)`
2. If the operator gave a custom folder path (e.g., `Downloads/Episode 4`), treat that folder as **100% read-only** — never move, rename, or overwrite original renders.

## 2. Contact-Sheet Build & Medium-Tier AI Vision Sweep
1. Build labeled `3x4` (`12` scenes/sheet at `640x360px` — 1.78x sharper than `4x6` so detached heads, double-tipped blades, extra arms, and duplicate staffs stay visible) contact sheets into `<appDataDir>\brain\<conversation-id>\scratch\`:
   ```powershell
   python "C:\Users\MIchaelangelo\Documents\My Brand\02_Ventures & Digital Products\Manhwa Recap Studio\studio\scripts\build-vision-sheets.py" --src "<images_dir>" --out "<scratch_dir>"
   ```
2. Load `state_events.jsonl` (and `01_Episode_Subtitles.srt` when auditing user-reported timestamps) before inspecting every `sheet_BXX.jpg` with `read_file` on **`Medium`** (never High/Argon). Check **both per-frame quality AND frame-to-frame continuity**:
   - **MANDATORY Pass 1 — Anatomy, Weapon Silhouette & Prop Cardinality Sweep:** Inspect EVERY cell for: (a) **Head/Neck/Limb Integrity** (1 head seated cleanly on collar, 2 arms, 2 hands, zero detached heads, zero 3rd arms, natural finger grip); (b) **Weapon Silhouette & Ownership** (`<= 1` weapon per single-weapon actor, single tip — zero double-tipped daggers/blades, zero MC holding rival/forbidden weapons, zero dual cloned staffs); (c) **Character Count & Scale Parity** (zero duplicate MCs/gallery clones, consistent adult/teen height proportions, zero characters inside unpopulated establishing shots). **MUST open the individual full-resolution `IMG_XXX.jpg`** on any high-VFX/dark-background combat frame, HUD plate, or close-up weapon/prop frame before marking it clean.
   - **Attack Vector, Beam Origin & Combat Posture:** Verify every beam/projectile originates from the aimed weapon tip or casting hand toward the target (never off-screen/opposite direction) and flag stiff upright idle/A-poses during active combat.
   - **Cross-Frame Buff & Limb-Armor Continuity:** Track active elemental gauntlets, stone plating, lightning/fire auras, and transformations across their entire scene window (`IMG_start..IMG_end`); flag any frame where plating/VFX flickers off or drops to one arm only.
   - **Wireframe & Phantom Parity:** In Mindscape/hologram sequences, verify BOTH body AND held weapon match across 100% of frames (zero mixed solid-magma torso/weapon leftovers).
   - **Prop Identity, Hallucinations & Post-Destruction Persistence:** Verify named props match vault color/shape (zero generic tan books, zero crowns for shards, zero treasure chests/Persian rugs in bunkers) and verify shattered landmarks/crystals/doors/weapons never reappear intact in later scenes.
   - **Attire Damage & Elevation Continuity:** Verify single-side vs. dual-side battle-wear progression (`state_events.jsonl`) and vertical height separation (e.g., parapet/gallery vs. pit floor) never teleport between adjacent cuts.
   - **Stray Text, HUD Purity & Anti-Copy-Paste:** Scan ALL non-HUD frames for stray burned-in text boxes/gibberish; verify HUD plates are flat front-facing with zero meta-text headers (`"System HUD Panel"`), zero typos, and exact stat sync (`LV`/`HP`/`MP`/`CE`); flag `>2` identical copy-pasted backgrounds or poses.
3. For every flagged scene, write normalized circle coordinates (`[cx, cy, r]` in `0.0–1.0`) to `<scratch_dir>\issues.json` and draw **local red circles** (zero AI quota, `<1s`, originals untouched):
   ```powershell
   python "C:\Users\MIchaelangelo\Documents\My Brand\02_Ventures & Digital Products\Manhwa Recap Studio\studio\scripts\build-vision-sheets.py" --annotate --src "<images_dir>" --out "<scratch_dir>\annotated" --issues "<scratch_dir>\issues.json"
   ```

## 3. Simple Plain-List Report & Targeted Vision Fix Handoff
1. **Plain Numbered List Only (No Markdown Tables):** Output every flagged scene as one clean numbered line with a clickable `file:///` link to its red-circled image:
   - `1. IMG_073 — Solid boss instead of cyan wireframe -> [IMG_073_issue.jpg](file:///...)`
2. **If Mode = Fix Flagged Scenes:**
   - Patch **ONLY** the flagged scene IDs in `batches/patch_BXX.json` (never rewrite clean scenes).
   - Re-run `node studio/scripts/run-ep-pipeline.js <franchiseId> <episodeId> --compile` to sync the **in-studio `02_Prompt_Matrix.md`** (Exit Code `0`).
   - Export **ONLY** the flagged scenes into a ready-to-paste Markdown Wave-of-6 deck with exact `TARGET COLLECTION` placement at the top of each block:
     ```powershell
     node studio/scripts/export-fix-batch.js <franchiseId> <episodeId> <FLAGGED_IDS> --label "Vision Fix"
     ```
   - Mirror the full copy-pasteable Markdown Fix Deck into a clickable `UserFacing: true` Artifact card and link it directly on Line 1 of the response.
3. **Series-Isolated Prevention Lock (`EP_N+1` Onward):** Append any recurring systemic prevention rules strictly inside that franchise's `Series_Bible.md` (`EP_N+1` onward) so rules never bleed into other series.
