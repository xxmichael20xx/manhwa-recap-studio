---
name: manhwa-launch
description: YouTube & TikTok/Shorts release packaging hub. Enforces YouTube_Locked_Package.md SSOT, Discrete (Part X)/(Complete) & legacy accumulative (Episode 1-N) title cadences (<=100 chars, >=120m Acts), plain episode timestamps, and Multi-Shorts extraction kits. Trigger with /launch.
---

# 🚀 Manhwa YouTube & Shorts Release Packaging Hub (`/launch`)

## 1. Strict Context Verification & Zero Studio Code Mutation Gate
- **Missing Context Halt:** Confirm target franchise and upload number (`Episode 1` standalone vs. `Episode 1-N` compilation) via `ask_question` if unspecified. Verify compiled master MP4s exist on disk before naming any episode in a compilation.
- **Zero Code Mutation Law:** Never edit `packagingService.js`, `fileService.js`, or Vue files when updating launch packages. Write strictly to `00_Series_Bible_and_Character_DNA/YouTube_Locked_Package.md` and `EPXX/03_YouTube_Package.md`.

## 1.1 Atomic Operator Selection Lock Gate
- **Deterministic Selection Lock:** Immediately after the operator selects a Title and Thumbnail via `ask_question`, the agent MUST run:
  `node studio/scripts/lock-launch.js <franchiseId> --title "<Selected Title>" --thumb "<Image File>" --concept "<A|B|C>"`
- **Live Ingestion Gate:** The agent MUST verify `lock-launch.js` exits with Code 0. This ensures the Master Series Bible (`00_Series_Bible_and_Character_DNA/YouTube_Locked_Package.md`), episodic packages, and disk thumbnail files are atomically synchronised and verified against the live Studio API.

## 2. Release Cadence Architecture Governance
1. **Series 07+ & Series 04 Arc 4 (`EP10+`) Standard (Discrete Act / Part Model — Standalone Debut + Hook-First Suffix):**
   - **Upload Cadence:** Each upload compiles a complete Act ($\ge 120$ mins / 2h+; `5–6` episodes per Act under `storyteller_velocity`). Standalone uploads `< 120` mins are prohibited. Debut Act 1 uses a pure standalone hook title with **zero `(Part 1)` prefix or suffix**; sequels append the part tag at the **END** (`<= 100` chars), and every Part uses distinct thumbnail artwork (zero reused Part 1 art on Part 2+):
     - Act 1 (Debut): `<Hook Title>` (no `(Part 1)` tax) | Badge `PART 1` (optional)
     - Act 2: Title suffix `<Hook Title> (Part 2)` | Badge `PART 2`
     - Act 3: Title suffix `<Hook Title> (Part 3)` | Badge `PART 3`
     - Full Marathon: Title suffix `<Hook Title> (Complete)` | Badge `COMPLETE`
   - **Description Invariant:** Must explicitly state the episodic span where it ends (e.g. `🎬 Release: Part 1 — Act 1 Feature (Covers Episodes 01 - 05)`).
2. **Series 01–03 & Series 04 Part 1 (`EP01–EP09`) Standard (Legacy Accumulative Stacking — Option 2, Hook-First Suffix):**
   - Strictly preserve the original accumulative model with the tag at the **END**: `<Hook Title> (Episode 1)` -> `<Hook Title> (Episode 1-2)` -> `<Hook Title> (Episode 1-N)` with badge `1 - N` and plain episode timestamps.

## 3. Two-Mode Locked Title & Description State Machine (`YouTube_Locked_Package.md`)
1. **MODE A — First Run (`YouTube_Locked_Package.md` Does Not Exist / EP01):**
   - Present strictly **3 High-CTR Title Options** formatted hook-first (standalone `<Hook Title>` with zero `(Part 1)` for Series 07+ Act 1; `<Hook Title> (Episode 1)` for legacy Series 01-04; base title $\le 84$ chars) via `ask_question`.
   - **Zero-Placeholder & Engagement Gate:** Verify `lock-launch.js --verify-only` exits `0` (zero unresolved `{{...}}` tokens), include a polarizing story-debate pinned comment, and group multi-act releases into YouTube Podcasts.
   - Upon selection, lock the winning title, SEO description, evergreen subscribe CTA, and thumbnail concept into `YouTube_Locked_Package.md` and `EP01/03_YouTube_Package.md`.
   - **YouTube YPP & AI Disclosure Lock:** In YouTube Studio upload settings, leave **"Altered or synthetic content" = NO** (stylized 2D manhwa animation does not require realistic-media disclosure). Require `en-US-AndrewMultilingualNeural` (or expressive v2/human voice) on all new series/Acts.
   - **Original-IP & Anti-Template Metadata Law:** NEVER write `"fair use"`, `"adaptation"`, or third-party IP hashtags (`#sololeveling`, etc.) in descriptions. Always include a 1-line original-fiction statement (`100% original story, script, custom 2D artwork, and original audio production`).
2. **MODE B — Subsequent Runs (`YouTube_Locked_Package.md` Exists / EP02+):**
   - **Unique Per-Part Act Synopsis Law:** Preserve the base series title + trailing Part suffix, but write a **unique 2-paragraph Act synopsis** and Part-specific community question for every new Part (never copy-paste Part 1's synopsis verbatim onto Part 2+). Do not upload `(Complete)` marathons until after YPP approval.
3. **Mandatory High-CTR Google Flow Thumbnail Deck Export (Section 5):**
   - Always include all 3 Vault character-bound `16:9` High-CTR archetypes (`Concept A` Split Transformation, `Concept B` Antagonist Panic, `Concept C` Climax Clash) using exact `@{Entity Name}` tokens and `character_refs="..."`.
   - Export a ready-to-paste Google Flow Markdown deck (`Downloads/<Series>_PartX_Thumbnails_Deck.md`) with `TARGET COLLECTION`, `WAVE EXECUTION: 3 thumbnails`, and `DIEGETIC TEXT WHITELIST: NONE` (clean top-left safe zone for `#FFD700` `PART X` badge), and mirror it into a clickable `UserFacing: true` Artifact card linked on Line 1.

## 4. TikTok & YouTube Shorts Multi-Shorts Kit (`03_YouTube_Package.md`)
Include in Section 6 of `03_YouTube_Package.md`:
- **Titles:** Strictly `< 100 characters` (target 65–85 chars, max 92 chars + emoji).
- **Slice Bounds:** `Short 01` (`<!-- CLIMAX_START -->` to `<!-- CLIMAX_END -->`, ~45–56s + 3s outro $\le 59$s) and `Short 02` (`<!-- SHORT_EARLY_START -->` to `<!-- SHORT_EARLY_END -->`, ~45–55s).
- **Continuous Binge Copy:** On-screen text overlays, captions, and pinned bio comments using continuous story phrasing (zero fixed minute counts).
